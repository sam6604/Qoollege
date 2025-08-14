import Image from "next/image";

export function Logo() {
  return (
    <div className="mx-auto">
      <Image
        src="/qoollege.png"
        alt="Qoollege"
        width={185}
        height={185}
        priority
        className="block dark:hidden"
      />
      <Image
        src="/qoollege-dark.png"
        alt="Qoollege"
        width={185}
        height={185}
        priority
        className="hidden dark:block"
      />
    </div>
  );
}
