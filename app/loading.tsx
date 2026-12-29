export default function Loading() {
  return (
    <main className="page">
      <div className="skeleton" style={{ width: 180, height: 14, marginBottom: 16 }} />
      <div className="skeleton" style={{ width: "60%", height: 64, marginBottom: 18 }} />
      <div className="skeleton" style={{ width: "42%", height: 18, marginBottom: 28 }} />
      <div className="grid-3">
        <div className="card-plain"><div className="skeleton" style={{ height: 120 }} /></div>
        <div className="card-plain"><div className="skeleton" style={{ height: 120 }} /></div>
        <div className="card-plain"><div className="skeleton" style={{ height: 120 }} /></div>
      </div>
    </main>
  );
}
