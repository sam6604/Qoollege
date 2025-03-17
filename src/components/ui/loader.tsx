import clsx from "clsx";

export default function Loader(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      className={clsx("text-gray-300 animate-spin size-6", props.className)}
      viewBox="0 0 64 64"
    >
      <path
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="5"
        d="M32 3a29 29 0 1 1 0 58 29 29 0 0 1 0-58"
      ></path>
      <path
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="5"
        d="M32 3a29 29 0 0 1 27.576 37.976"
        className="text-primary"
      ></path>
    </svg>
  );
}
