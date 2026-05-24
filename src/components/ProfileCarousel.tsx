import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';

import ProfileCard from './ProfileCard';

interface Props {
  title: string;
  profiles: any[];
  onSelect: (profile: any) => void;
}

export default function ProfileCarousel({
  title,
  profiles,
  onSelect
}: Props) {

  if (!profiles.length) return null;

  return (
    <section className="mb-16">

      <div className="flex items-center justify-between mb-6">

        <h2 className="text-3xl font-bold text-white">
          {title}
        </h2>

      </div>

      <Swiper
        spaceBetween={20}
        slidesPerView={1.2}
        breakpoints={{
          640: {
            slidesPerView: 2.2,
          },
          1024: {
            slidesPerView: 4,
          },
        }}
      >

        {profiles.map((profile) => (

          <SwiperSlide key={profile.id}>

            <div onClick={() => onSelect(profile)}>

              <ProfileCard
                name={profile.name}
                age={profile.age}
                location={profile.location}
                neighborhood={profile.neighborhood}
                street={profile.street}
                image={
                  profile.image ||
                  (profile.images && profile.images[0]) ||
                  ''
                }
                price={profile.price}
                isVip={profile.isVip}
                online={profile.online}
                planType={profile.planType}
                hasVideos={
                  profile.videos &&
                  profile.videos.length > 0
                }
              />

            </div>

          </SwiperSlide>

        ))}

      </Swiper>

    </section>
  );
}