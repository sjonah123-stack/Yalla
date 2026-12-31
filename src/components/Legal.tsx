/**
 * Links to the hosted legal pages (privacy.html / terms.html, static files beside the app).
 * Web build only: the single-file artifact has no sign-in and must not depend on a link out.
 */
const PRIVACY = "/privacy";
const TERMS = "/terms";

/** The line beside a Google sign-in control. */
export function SignInTerms({ className = "" }: { className?: string }) {
  if (__ARTIFACT__) return null;
  return (
    <p className={("legal-note " + className).trim()}>
      By signing in you agree to the <a href={TERMS}>Terms</a> and{" "}
      <a href={PRIVACY}>Privacy policy</a>.
    </p>
  );
}

/** Settings footer: both pages, as tap-sized links. */
export function LegalLinks() {
  if (__ARTIFACT__) return null;
  return (
    <nav className="legal-links" aria-label="Legal">
      <a href={PRIVACY}>Privacy policy</a>
      <a href={TERMS}>Terms of use</a>
    </nav>
  );
}
