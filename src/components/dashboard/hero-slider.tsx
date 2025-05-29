"use client";

import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination } from "swiper/modules";

// Import Swiper styles
import "swiper/css";
import "swiper/css/pagination";
import "swiper/css/autoplay";
import Link from "next/link";
import Image from "next/image";

const slides = [
  // {
  //   id: 1,
  //   title: "Find Universities and Colleges that suit you",
  //   image: "/dashboard/slider/vector.png",
  // },
  // {
  //   id: 2,
  //   title: "Discover Your Perfect Educational Path",
  //   image: "/dashboard/slider/vector.png",
  // },
  {
    id: 3,
    title: "Explore Top Universities Worldwide",
    image: "/dashboard/slider/vector.png",
  },
];

export function HeroSlider() {
  return (
    <div className="relative overflow-hidden rounded-xl bg-[#0F172A] text-white">
      <Swiper
        direction="vertical"
        className="h-[400px]"
        modules={[Autoplay, Pagination]}
        autoplay={{
          delay: 5000,
          disableOnInteraction: false,
        }}
        pagination={{
          clickable: true,
          renderBullet: function (index, className) {
            return `<span class="${className} custom-pagination-bullet"></span>`;
          },
        }}
        loop={true}
      >
        {slides.map((slide) => (
          <SwiperSlide key={slide.id}>
            <div className="relative flex flex-col-reverse sm:flex-row h-full">
              <div className="relative z-10 flex h-full flex-col justify-center px-4 sm:p-8">
                <h1 className="mb-6 max-w-sm lg:max-w-md xl:max-w-2xl text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-semibold">
                  {slide.title}
                </h1>
                <Link href={`/universities`}>
                  <Button
                    className="w-fit gap-2 bg-primary hover:bg-main/80"
                    size="lg"
                  >
                    <Compass className="h-5 w-5" />
                    Explore Universities
                  </Button>
                </Link>
              </div>
              <div className="sm:absolute right-0 top-1/2 sm:-translate-y-1/2 justify-self-start">
                <Image
                  src={slide.image}
                  alt="Graduation"
                  width={300}
                  height={300}
                  className="size-60 sm:size-68 object-contain"
                />
              </div>
            </div>
          </SwiperSlide>
        ))}
      </Swiper>

      <style jsx global>{`
        .swiper-pagination {
          display: flex;
          flex-direction: column;
          gap: 8px;
          right: 16px !important;
          left: auto !important;
          transform: translateY(-50%);
        }

        .custom-pagination-bullet {
          width: 8px;
          height: 8px;
          display: block;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.5);
          opacity: 1;
          transition: all 0.3s ease;
        }

        .swiper-pagination-bullet-active {
          background: #1e45fa;
          transform: scale(1.25);
        }
      `}</style>
    </div>
  );
}
