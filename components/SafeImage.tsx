import { getImageProps, type ImageProps } from "next/image";
import { cn } from "@/lib/utils";

type Props = Omit<ImageProps, "style">;

/**
 * next/image emits inline `style` attributes (including for `fill` positioning) which a
 * nonce-only `style-src` blocks. Build the same optimised srcSet with getImageProps and
 * drop the inline style, using Tailwind classes for the fill layout instead.
 */
export function SafeImage({ className, fill, ...rest }: Props) {
  const { props } = getImageProps({ ...rest, fill });
  const { style, ...img } = props;
  void style;
  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- alt is part of the spread img props
    <img
      {...img}
      className={cn(fill && "absolute inset-0 h-full w-full", "text-transparent", className)}
    />
  );
}
