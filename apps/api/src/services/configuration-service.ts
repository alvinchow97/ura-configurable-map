import {
  CONFIGURATION_SCHEMA_VERSION,
  createConfigurationSchema,
  formatIssues,
  type Configuration,
} from "@configurable-map/config-schema";
import { notFound, ProblemError, unauthorized } from "../errors.ts";
import {
  isUniqueViolation,
  type ConfigurationRecord,
  type ConfigurationRepository,
  type ListFilter,
} from "../repositories/configuration-repository.ts";
import type { User } from "../repositories/user-repository.ts";
import type {
  ConfigurationDto,
  ConfigurationSummaryDto,
  ListScope,
} from "../schemas/configuration.ts";

/**
 * Visibility rules (docs/architecture.md §5):
 *
 * | visibility | readable by          |
 * |------------|----------------------|
 * | system     | everyone             |
 * | published  | everyone             |
 * | private    | its owner only       |
 *
 * Someone else's private config is reported as **404, not 403**, so ids can't be probed
 * to learn that a private config exists.
 */
export const canRead = (
  config: Pick<ConfigurationRecord, "visibility" | "ownerId">,
  user: User | null,
) => config.visibility !== "private" || (user !== null && config.ownerId === user.id);

/** What a caller may set when creating a configuration. Everything else is decided by the server. */
export type CreateConfigurationInput = {
  name: string;
  description?: string | null | undefined;
  body: Configuration;
};

export const createConfigurationService = (repo: ConfigurationRepository) => {
  const assertDatasetExists = async (datasetId: string) => {
    if (!(await repo.datasetExists(datasetId))) {
      throw notFound(`Dataset '${datasetId}' does not exist.`);
    }
  };

  return {
    async getDefault(datasetId: string): Promise<ConfigurationDto> {
      await assertDatasetExists(datasetId);
      const record = await repo.findDefault(datasetId);
      if (!record) throw notFound(`Dataset '${datasetId}' has no default configuration.`);
      return toDto(record);
    },

    async getById(id: string, user: User | null): Promise<ConfigurationDto> {
      const record = await repo.findById(id);
      if (!record || !canRead(record, user)) throw notFound(`Configuration ${id} not found.`);
      return toDto(record);
    },

    /**
     * Creates a custom configuration. The server decides everything except name,
     * description and body: it is always **private**, owned by the caller, never the
     * default, and on the current schema version. (No mass assignment: the route rejects
     * extra keys such as `visibility`.)
     *
     * - anonymous caller → 401 (writes need an identity)
     * - unknown dataset → 404
     * - body references unknown or non-numeric fields → 422, with `errors` paths in the
     *   same request-relative format as the route's 400s (`body.body.symbolConfig…`)
     * - same name already used by this caller on this dataset → 409
     */
    async create(
      datasetId: string,
      input: CreateConfigurationInput,
      user: User | null,
    ): Promise<ConfigurationDto> {
      if (!user) throw unauthorized("Creating a configuration needs the X-User-Id header.");

      const fields = await repo.findDatasetFields(datasetId);
      if (!fields) throw notFound(`Dataset '${datasetId}' does not exist.`);

      // Semantic validation against the dataset (structure was already checked by the route).
      const result = createConfigurationSchema(fields).safeParse(input.body);
      if (!result.success) {
        throw new ProblemError({
          status: 422,
          title: "Invalid configuration",
          detail: "The configuration doesn't match the dataset's fields.",
          errors: formatIssues(result.error).map((issue) => ({
            ...issue,
            path: issue.path ? `body.body.${issue.path}` : "body.body",
          })),
        });
      }

      try {
        const row = await repo.insert({
          datasetId,
          ownerId: user.id,
          name: input.name,
          description: input.description ?? null,
          visibility: "private",
          isDefault: false,
          schemaVersion: CONFIGURATION_SCHEMA_VERSION,
          body: result.data,
        });
        return toDto({ ...row, ownerDisplayName: user.displayName });
      } catch (err) {
        // The DB constraint is the source of truth for uniqueness. Checking first and
        // then inserting would race with a concurrent request.
        if (isUniqueViolation(err, "configurations_owner_dataset_name")) {
          throw new ProblemError({
            status: 409,
            title: "Conflict",
            detail: `You already have a configuration named '${input.name}' for this dataset.`,
            errors: [{ path: "body.name", message: "Name already in use" }],
          });
        }
        throw err;
      }
    },

    async list(
      datasetId: string,
      scope: ListScope,
      user: User | null,
    ): Promise<ConfigurationSummaryDto[]> {
      await assertDatasetExists(datasetId);
      const records = await repo.list(datasetId, scopeToFilter(scope, user));
      return records.map(toSummaryDto);
    },
  };
};

export type ConfigurationService = ReturnType<typeof createConfigurationService>;

const scopeToFilter = (scope: ListScope, user: User | null): ListFilter => {
  switch (scope) {
    case "all":
      return { kind: "visibleTo", userId: user?.id ?? null };
    case "system":
      return { kind: "system" };
    case "published":
      return { kind: "published" };
    case "mine":
      if (!user) throw unauthorized("scope=mine needs the X-User-Id header.");
      return { kind: "ownedBy", userId: user.id };
  }
};

const toSummaryDto = (r: ConfigurationRecord): ConfigurationSummaryDto => ({
  id: r.id,
  datasetId: r.datasetId,
  name: r.name,
  description: r.description,
  visibility: r.visibility,
  isDefault: r.isDefault,
  owner: r.ownerId ? { id: r.ownerId, displayName: r.ownerDisplayName ?? "" } : null,
  schemaVersion: r.schemaVersion,
  createdAt: r.createdAt.toISOString(),
  publishedAt: r.publishedAt?.toISOString() ?? null,
});

const toDto = (r: ConfigurationRecord): ConfigurationDto => ({ ...toSummaryDto(r), body: r.body });
