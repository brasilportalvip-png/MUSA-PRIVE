import { Play, Heart, MessageSquare, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, onSnapshot, limit, orderBy } from 'firebase/firestore';



export default function Shorts() {
  const [dynamicShorts, setDynamicShorts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Busca simplificada para evitar problemas de índice no Firestore
    const q = query(
      collection(db, 'profiles'),
      orderBy('updatedAt', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs
        .filter(doc => {
          const data = doc.data();
          return data.videos && Array.isArray(data.videos) && data.videos.length > 0;
        })
        .flatMap(doc => {
          const data = doc.data();
          return data.videos.map((videoUrl: string, index: number) => ({
            id: `${doc.id}-${index}`,
            profileId: doc.id,
            name: data.name,
            title: `Vídeo de ${data.name} 🔥`,
            video: videoUrl,
            plays: `${Math.floor(Math.random() * 20) + 5}k`,
            avatar: data.image || (data.images && data.images[0]) || ""
          }));
        });
      setDynamicShorts(docs);
      setLoading(false);
    }, (error) => {
      console.warn("Exibindo apenas vídeos estáticos:", error);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const allShorts = dynamicShorts;

  return (
    <div id="shorts-section" className="px-8 py-12 scroll-mt-20">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-2 h-8 bg-musa-pink rounded-full" />
        <h2 className="text-3xl font-display font-bold">Musa <span className="text-musa-pink">Shorts</span></h2>
      </div>

      <div className="flex gap-6 overflow-x-auto pb-4 pt-4 scrollbar-hide">
        {loading ? (
          <div className="flex items-center justify-center w-full py-20">
            <Loader2 className="animate-spin text-musa-gold" size={32} />
          </div>
        ) : (
          allShorts.map((short) => (
            <motion.div 
              key={short.id}
              whileHover={{ scale: 1.02 }}
              className="relative min-w-[280px] h-[480px] rounded-[2rem] overflow-hidden bg-musa-dark border border-white/5 shadow-2xl group"
            >
              <video 
                src={short.video} 
                className="w-full h-full object-cover"
                autoPlay
                loop
                muted
                playsInline
                onMouseOver={(e) => e.currentTarget.play()}
                 onMouseOut={(e) => e.currentTarget.pause()}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              
              <div className="absolute top-4 right-4 flex flex-col gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <button className="w-12 h-12 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white hover:text-musa-pink transition-all">
                  <Heart size={24} />
                </button>
                <button className="w-12 h-12 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white hover:text-blue-400 transition-all">
                  <MessageSquare size={24} />
                </button>
              </div>

              <div className="absolute bottom-8 left-6 right-6">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-10 h-10 rounded-full border-2 border-musa-pink overflow-hidden bg-musa-zinc shrink-0">
                    <img 
                      src={short.avatar} 
                      alt="" 
                      className="w-full h-full object-cover" 
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(short.name)}&background=1A1A1A&color=FF1493`;
                      }}
                    />
                  </div>
                  <div>
                    <span className="font-bold text-lg block leading-none mb-1 text-white shadow-sm">{short.name}</span>
                    <div className="flex items-center gap-1 text-[11px] text-gray-200 font-black uppercase tracking-widest drop-shadow-md">
                      <Play size={11} fill="currentColor" strokeWidth={3} />
                      {short.plays} views
                    </div>
                  </div>
                </div>
                <p className="text-sm text-white font-bold line-clamp-2 leading-tight drop-shadow-lg">
                  {short.title}
                </p>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
