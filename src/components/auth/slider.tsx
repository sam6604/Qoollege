'use client'

import * as React from 'react'
import { Swiper, SwiperSlide } from 'swiper/react'
import { Navigation, Autoplay, EffectFade } from 'swiper/modules'
import { ArrowLeft, MoveLeft, MoveRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Swiper as SwiperType } from 'swiper'
import { useRouter } from 'next/navigation'
import 'swiper/css'
import 'swiper/css/effect-fade'
import { Button } from '../ui/button'

export interface SlideContent {
  title: string
  image: string
}

interface AuthSliderProps {
  slides?: SlideContent[]
  className?: string
}

export function AuthSlider({ slides = [
  {
    title: "Discover colleges of interest using AI. Let AI help you find the colleges you're looking for.",
    image: "/auth/auth-img-2.webp",
  },
  {
    title: "Get personalized college recommendations based on your interests and goals.",
    image: "/auth/auth-img-2.webp",
  },
  {
    title: "Connect with other students and alumni to learn about their experiences.",
    image: "/auth/auth-img-2.webp",
  },
], className }: AuthSliderProps) {
  const [swiperInstance, setSwiperInstance] = React.useState<SwiperType | null>(null)
  const [activeIndex, setActiveIndex] = React.useState(0)

  const handlePrev = () => {
    swiperInstance?.slidePrev()
  }

  const handleNext = () => {
    swiperInstance?.slideNext()
  }

  const router = useRouter()

  return (
    <div className={cn('relative hidden lg:block h-screen w-full', className)}>
      <Swiper
        modules={[Navigation, Autoplay, EffectFade]}
        navigation={false}
        effect="fade"
        autoplay={{
          delay: 7000,
          disableOnInteraction: false,
        }}
        loop
        className="h-full w-full"
        onSwiper={setSwiperInstance}
        onSlideChange={(swiper) => setActiveIndex(swiper.realIndex)}

      >
        {slides.map((slide, index) => (
          <SwiperSlide key={index}>
            <div
              className="relative h-full w-full bg-cover bg-center transition-opacity duration-7000"
              style={{ backgroundImage: `url(${slide.image})` }}
            >
              <div className="absolute inset-0 bg-black/40" />
              <div className="absolute top-3 left-1/2 w-[90%] max-w-3xl -translate-x-1/2 rounded-2xl bg-white/10 p-5 backdrop-blur-md">
                <Button size={"sm"} className='bg-white/10 text-white hover:bg-white/20 transition-colors mb-2' onClick={() => router.back()}>
                  <div className="flex items-center gap-2">
                    <ArrowLeft />
                    Go Back
                  </div>
                </Button>
                <h2 className="mb-8 text-3xl font-medium text-white">
                  {slide.title}
                </h2>
                <div className="flex items-center justify-between">
                  <div className="flex gap-4">
                    <button
                      onClick={handlePrev}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
                    >
                      <MoveLeft className="h-6 w-6" />
                    </button>
                    <button
                      onClick={handleNext}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
                    >
                      <MoveRight className="h-6 w-6" />
                    </button>
                  </div>
                  <div className="text-sm text-white">
                    {activeIndex + 1} / {slides.length}
                  </div>
                </div>
              </div>
            </div>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  )
}

