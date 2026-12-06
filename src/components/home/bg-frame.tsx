import { cn } from "@/lib/utils";

interface Props {
    imageUrl: string;
    className?: string;
    alt?: string;
    width?: number;
    height?: number;
}

export default function BgFrame({ imageUrl, className, alt = "Image frame", width, height }: Props) {
    return (
        <div
            className={cn(
                "relative dark:bg-accent overflow-hidden p-1.5",
                className
            )}
        >
            <img
                src={imageUrl}
                alt={alt}
                width={width}
                height={height}
                className="w-full h-auto object-cover"
            />
        </div>
    );
}