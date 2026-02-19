import Image from "next/image";

interface LogoProps {
  className?: string;
}

export function Logo({ className }: LogoProps) {
  return (
    <div className={className}>
      <Image
        src="/logo/evalda_logo_light_mode.svg"
        alt="Evalda"
        width={100}
        height={28}
        className="h-10 w-auto block dark:hidden"
        priority
      />
      <Image
        src="/logo/evalda_logo_dark_mode.svg"
        alt="Evalda"
        width={100}
        height={28}
        className="h-10 w-auto hidden dark:block"
        priority
      />
    </div>
  );
}
