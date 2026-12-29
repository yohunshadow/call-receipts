import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page">
      <h1 className="section-title">This page is not on the tape.</h1>
      <p className="lede">The receipt you asked for is missing, or the link is old.</p>
      <Link className="btn mint" href="/">Back home</Link>
    </main>
  );
}
