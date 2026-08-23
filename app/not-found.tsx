import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center text-white">
      <h1 className="text-6xl font-bold text-brand-400">404</h1>
      <h2 className="mt-4 text-2xl font-semibold">Página no encontrada</h2>
      <p className="mt-2 text-sm text-slate-400">
        La página que estás buscando no existe o fue movida.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center justify-center rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-medium text-white shadow-lg transition-all hover:bg-brand-400"
      >
        Volver al inicio
      </Link>
    </div>
  );
}
