import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Pagination } from 'swiper/modules';
import { Autoplay, FreeMode, Navigation, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';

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
    <section className="mb-16 overflow-hidden">

      <div className="flex items-center justify-between mb-6">

        <h2 className="text-3xl font-bold text-white">
          {title}
        </h2>

      </div>

      <Swiper
modules={[Autoplay, FreeMode, Navigation, Pagination]}
autoplay={{
  delay: 2500,
  disableOnInteraction: false,
}}
  spaceBetween={20}
  slidesPerView={'auto'}
freeMode={true}
  grabCursor={true}
  navigation={true}
  pagination={{ clickable: true }}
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