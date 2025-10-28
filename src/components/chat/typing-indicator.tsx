import Image from "next/image";

export const TypingIndicator = () => (
  <div className="flex items-start gap-3">
    <div className="shrink-0 w-8 h-8 rounded-full overflow-hidden">
      <Image
        src="/Ollie-logo1.png"
        alt="Ollie"
        width={32}
        height={32}
        className="w-full h-full object-cover"
      />
    </div>
    <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-3 max-w-xs">
      <div className="flex items-center gap-1">
        <div className="flex gap-1">
          <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
          <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
          <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce"></div>
        </div>
        <span className="text-xs text-muted-foreground ml-2">
          Ollie is thinking...
        </span>
      </div>
    </div>
  </div>
);
