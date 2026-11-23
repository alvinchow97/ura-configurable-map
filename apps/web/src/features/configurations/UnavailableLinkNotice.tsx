type Props = {
  isAnonymous: boolean;
  onDismiss: () => void;
};

/**
 * Shown when a ?config= link can't be opened (#16). The map falls back to the standard
 * view. The wording deliberately doesn't say whether the config exists, matching the
 * API's 404-not-403 (a private config's existence isn't revealed).
 */
export const UnavailableLinkNotice = ({ isAnonymous, onDismiss }: Props) => (
  <div className="notice" role="alert">
    <span>
      <strong>This link&apos;s configuration isn&apos;t available.</strong> It may be private, or
      the link may be wrong. {isAnonymous && "If it's yours, choose your user in “Viewing as”. "}
      Showing the standard view instead.
    </span>
    <button type="button" onClick={onDismiss}>
      Show standard view
    </button>
  </div>
);
