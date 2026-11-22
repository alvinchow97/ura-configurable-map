import { notFound, unauthorized } from "../errors.ts";
import type {
  ConfigurationRecord,
  ConfigurationRepository,
  ListFilter,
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
