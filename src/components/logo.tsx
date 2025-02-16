import Image from 'next/image'

export function Logo() {
  return (
    <div className="mx-auto">
      <Image
        src="/logo.svg"
        alt="Qoollege"
        width={185}
        height={185}
        priority
      />
    </div>
  )
}

