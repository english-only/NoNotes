/**
 * The colour field behind the opening folio. Three slow, soft fields — indigo,
 * saffron, cream — so the paper carries colour without a graphic or an image.
 */
export function Aurora() {
  return (
    <div aria-hidden="true" className="mk-aurora">
      <span className="mk-aurora__field mk-aurora__field--indigo" />
      <span className="mk-aurora__field mk-aurora__field--saffron" />
      <span className="mk-aurora__field mk-aurora__field--cream" />
    </div>
  );
}
