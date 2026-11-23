import { useCallback, useEffect, useMemo, useState } from "react";
import { isNumericField, validateConfiguration } from "@configurable-map/config-schema";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import "@arcgis/map-components/components/arcgis-map";
import "@arcgis/map-components/components/arcgis-legend";
import "@arcgis/map-components/components/arcgis-feature-table";
import "@arcgis/map-components/components/arcgis-expand";
import type { ArcgisMapCustomEvent } from "@arcgis/map-components";
import {
  useConfiguration,
  useConfigurationList,
  useCreateConfiguration,
  useDefaultConfiguration,
  usePublishConfiguration,
  useUsers,
} from "./api/queries.ts";
import { StatusBar } from "./components/StatusBar.tsx";
import { DATASET_ID, FEATURE_LAYER_URL } from "./config.ts";
import { ConfigurationPicker } from "./features/configurations/ConfigurationPicker.tsx";
import { PublishControl } from "./features/configurations/PublishControl.tsx";
import { isUnavailableLink } from "./features/configurations/share.ts";
import { ShareControl } from "./features/configurations/ShareControl.tsx";
import { UnavailableLinkNotice } from "./features/configurations/UnavailableLinkNotice.tsx";
import { useConfigParam } from "./features/configurations/url.ts";
import { EditorPanel } from "./features/editor/EditorPanel.tsx";
import { SaveDialog } from "./features/editor/SaveDialog.tsx";
import { useDraft } from "./features/editor/useDraft.ts";
import { useDebouncedValue } from "./hooks/useDebouncedValue.ts";
import { setCurrentUserId, useCurrentUserId } from "./identity/useCurrentUser.ts";
import { isVisibleTo } from "./identity/switching.ts";
import { UserSwitcher } from "./identity/UserSwitcher.tsx";
import { configure } from "./map/configure.ts";
import { fetchFieldRange, toDatasetFields } from "./map/fields.ts";

export default function App() {
  const [layer, setLayer] = useState<FeatureLayer | null>(null);
  // Kept in state (not a ref), so mounting the table re-runs the effect that applies the config.
  const [table, setTable] = useState<HTMLArcgisFeatureTableElement | null>(null);

  // Stub identity (#14): "Viewing as" a demo user, sent as X-User-Id.
  const userId = useCurrentUserId();
  const users = useUsers();
  // Forget a stored id the API doesn't know (e.g. after a database reset). The API 401s an
  // unknown X-User-Id rather than treating it as anonymous, so keeping it would break every request.
  useEffect(() => {
    if (userId && users.data && !users.data.items.some((user) => user.id === userId)) {
      setCurrentUserId(null);
    }
  }, [userId, users.data]);

  // Which configuration is applied: the one in ?config= if set (picker choice, reload,
  // Back/Forward), otherwise the dataset's default (#9). Selecting the default clears the
  // param, so the base URL always means "default".
  const [selectedId, select] = useConfigParam();
  const defaultConfiguration = useDefaultConfiguration(DATASET_ID);
  const selectedConfiguration = useConfiguration(selectedId, userId);
  // A ?config= link this user can't open (private, missing, malformed) falls back to the
  // default with a notice (#16), rather than an unstyled map and a bare error.
  const linkUnavailable = selectedId !== null && isUnavailableLink(selectedConfiguration.error);
  const activeQuery = selectedId && !linkUnavailable ? selectedConfiguration : defaultConfiguration;
  const activeConfiguration = activeQuery.data;

  const list = useConfigurationList(DATASET_ID, userId);

  // Editing (#11): a draft copy of the active configuration, previewed on the map.
  const [isEditing, setEditing] = useState(false);
  const draft = useDraft(activeConfiguration);
  const confirmDiscard = () =>
    !draft.isDirty || window.confirm("Discard your unsaved changes to this configuration?");

  // Save as… (#13): a new, private configuration owned by the current user.
  const [isSaveOpen, setSaveOpen] = useState(false);
  const createConfiguration = useCreateConfiguration(DATASET_ID, userId);
  // Publish (#15): share the active configuration with everyone.
  const publishConfiguration = usePublishConfiguration(userId);
  const saveDraftAs = async ({
    name,
    description,
  }: {
    name: string;
    description: string | null;
  }) => {
    if (!draft.body) return;
    const created = await createConfiguration.mutateAsync({ name, description, body: draft.body });
    // The new config becomes the active one (the URL too). The draft resets to it, so the
    // editor stays open on the saved version with "no changes".
    draft.reset();
    select(created.id);
    setSaveOpen(false);
  };

  const handleSelect = (id: string) => {
    if (!confirmDiscard()) return;
    draft.reset();
    select(id === defaultConfiguration.data?.id ? null : id);
  };
  // Switching user while viewing the previous user's private config would show the new
  // user a 404, so fall back to the default instead. The draft (if any) is kept.
  const handleUserChange = (id: string | null) => {
    if (!isVisibleTo(activeConfiguration, id)) select(null);
    setCurrentUserId(id);
  };

  const closeEditor = () => {
    if (!confirmDiscard()) return;
    draft.reset();
    setEditing(false);
  };

  // Warn before leaving the page with unsaved edits.
  useEffect(() => {
    if (!draft.isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft.isDirty]);

  // The layer's fields, in the REST form the shared validators use.
  const fields = useMemo(() => (layer ? toDatasetFields(layer.fields) : []), [layer]);
  const numericFields = useMemo(() => fields.filter(isNumericField), [fields]);
  const getRange = useCallback(
    (field: string) => (layer ? fetchFieldRange(layer, field) : Promise.resolve(null)),
    [layer],
  );

  // The same rules as the API (structure + fields), so problems show while editing.
  const issues = useMemo(() => {
    if (!draft.body) return {};
    const result = validateConfiguration(draft.body, fields.length ? fields : undefined);
    return result.success ? {} : Object.fromEntries(result.issues.map((i) => [i.path, i.message]));
  }, [draft.body, fields]);

  // What the map shows: the draft (or the saved config when not editing), debounced so
  // typing stays smooth, and applied only while valid. An invalid draft leaves the last
  // valid version on the map. The starter applied configs in the table's ref callback,
  // which re-ran on every render.
  const previewBody = useDebouncedValue(draft.body, 150);
  useEffect(() => {
    if (!layer || !table || !previewBody) return;
    if (!validateConfiguration(previewBody, fields.length ? fields : undefined).success) return;
    configure(layer, table, previewBody);
  }, [layer, table, previewBody, fields]);

  const handleReady = useCallback((event: ArcgisMapCustomEvent<void>) => {
    const view = event.target.view;

    const layer = new FeatureLayer({
      url: FEATURE_LAYER_URL,
      outFields: ["*"],
      popupTemplate: {
        title: "{Cmn_Name} (Tree {Tree_ID})",
        content: [
          {
            type: "fields",
            fieldInfos: [
              { fieldName: "Sci_Name", label: "Scientific name" },
              { fieldName: "Status", label: "Status" },
              { fieldName: "Condition", label: "Condition" },
              { fieldName: "Height", label: "Height (ft)" },
              { fieldName: "Native", label: "Native" },
              { fieldName: "Land_Use", label: "Land use" },
            ],
          },
        ],
      },
    });

    view?.map?.add(layer);
    layer.when(() => {
      if (layer.fullExtent) view?.goTo(layer.fullExtent).catch(() => {});
      setLayer(layer);
    });
  }, []);

  return (
    <div className="app">
      <StatusBar
        trailing={
          <UserSwitcher
            users={users.data?.items}
            value={userId}
            onChange={handleUserChange}
            isLoading={users.isPending}
          />
        }
        configuration={activeConfiguration}
        // Also "loading" while showing the previous config as a placeholder during a switch.
        isLoading={activeQuery.isPending || activeQuery.isPlaceholderData}
        error={activeQuery.error}
        onRetry={() => void activeQuery.refetch()}
      >
        <ConfigurationPicker
          items={list.data?.items}
          currentUserId={userId}
          value={(linkUnavailable ? null : selectedId) ?? defaultConfiguration.data?.id ?? null}
          onChange={handleSelect}
          isLoading={list.isPending}
          hasError={list.isError}
        />
        <button
          type="button"
          className="toolbar-button"
          aria-pressed={isEditing}
          disabled={!activeConfiguration}
          onClick={() => (isEditing ? closeEditor() : setEditing(true))}
        >
          {isEditing ? "Close editor" : "Edit"}
        </button>
        <PublishControl
          configuration={activeConfiguration}
          currentUserId={userId}
          onPublish={(id) => publishConfiguration.mutate(id)}
          isPublishing={publishConfiguration.isPending}
          // Only show an error for the configuration it happened to.
          error={
            publishConfiguration.variables === activeConfiguration?.id
              ? publishConfiguration.error
              : null
          }
        />
        <ShareControl configuration={activeConfiguration} />
      </StatusBar>
      {linkUnavailable && (
        <UnavailableLinkNotice isAnonymous={userId === null} onDismiss={() => select(null)} />
      )}
      <div className="workspace">
        <div className="workspace__main">
          <arcgis-map
            id="map"
            basemap="topo-vector"
            onarcgisViewReadyChange={handleReady}
            style={{ flex: 1, minHeight: 0 }}
          >
            {/* "floating": the default "auto" mode turns into a full-screen drawer when
                the editor narrows the map, covering it. */}
            <arcgis-expand slot="bottom-left" expanded mode="floating">
              <arcgis-legend />
            </arcgis-expand>
          </arcgis-map>
          {layer && (
            <arcgis-feature-table
              ref={setTable}
              referenceElement="map"
              layer={layer}
              style={{ height: "40vh" }}
            />
          )}
        </div>
        {isEditing && activeConfiguration && draft.body && (
          <EditorPanel
            baseName={activeConfiguration.name}
            draft={draft.body}
            isDirty={draft.isDirty}
            fields={fields}
            numericFields={numericFields}
            getRange={getRange}
            issues={issues}
            onChange={draft.setDraft}
            onReset={draft.reset}
            onClose={closeEditor}
            onSaveAs={() => setSaveOpen(true)}
          />
        )}
        {isSaveOpen && activeConfiguration && (
          <SaveDialog
            initialName={`${activeConfiguration.name} (copy)`}
            blockedReason={
              userId
                ? null
                : "Choose a user in “Viewing as” to save: saved configurations belong to a user."
            }
            onSave={saveDraftAs}
            onCancel={() => setSaveOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
