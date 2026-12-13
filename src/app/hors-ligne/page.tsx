export const metadata = { title: 'Hors ligne' };

export default function Offline() {
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="text-2xl font-bold text-plum-900">Tu es hors ligne</h1>
      <p className="mt-3 text-ink-600">Polyamour a besoin d’une connexion pour afficher tes messages et les profils. Réessaie dès que le réseau revient.</p>
    </div>
  );
}
