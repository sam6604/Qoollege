import Image from 'next/image'

export function VarsityLogo() {
  return (
    <div className="mx-auto">
      <Image
        src="/logo.svg"
        alt="Varsity"
        width={185}
        height={185}
        priority
      />
    </div>
  )
}

