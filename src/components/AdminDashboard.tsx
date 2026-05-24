import CreateAdForm from './CreateAdForm';
import { useEffect, useState } from 'react';
import { collection, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';

export default function AdminDashboard() {

  const [profiles, setProfiles] = useState<any[]>([]);
const [showCreateAd, setShowCreateAd] = useState(false);

  useEffect(() => {

    const unsubscribe = onSnapshot(
      collection(db, 'profiles'),
      (snapshot) => {

        const data = snapshot.docs.map((docItem) => ({
  id: docItem.id,
  ...docItem.data()
}));

        setProfiles(data);
      }
    );

    return () => unsubscribe();

  }, []);

  const handleDelete = async (id: string) => {

    const confirmDelete = confirm('Excluir anúncio?');

    if (!confirmDelete) return;

    try {

      await deleteDoc(doc(db, 'profiles', id));

      alert('Anúncio excluído');

    } catch (error) {

      console.error(error);

      alert('Erro ao excluir');

    }
  };

  return (
    <div className="p-8">

      <h1 className="text-3xl font-bold mb-8 text-white">
        PAINEL ADMIN
      </h1>



<button
  onClick={() => setShowCreateAd(true)}
  className="bg-musa-pink text-white px-4 py-2 rounded-xl mb-6"
>
  Criar anúncio
</button>




      <div className="space-y-4">

        {profiles.map((profile) => (

          <div
            key={profile.id}
            className="bg-zinc-900 border border-white/10 rounded-2xl p-4 flex items-center justify-between"
          >

            <div>
              <h2 className="text-white font-bold">
                {profile.name}
              </h2>

              <p className="text-gray-400 text-sm">
                {profile.location}
              </p>
            </div>

            <button
              onClick={() => handleDelete(profile.id)}
              className="bg-red-500 text-white px-4 py-2 rounded-xl"
            >
              Excluir
            </button>



          </div>
        ))}


<CreateAdForm
  isOpen={showCreateAd}
  onClose={() => setShowCreateAd(false)}
  onComplete={() => setShowCreateAd(false)}
/>


      </div>

    </div>
  );
}