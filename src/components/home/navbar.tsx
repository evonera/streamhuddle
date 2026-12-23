import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import GithubIcon from "@hugeicons/core-free-icons/GithubIcon";
import Menu01Icon from "@hugeicons/core-free-icons/Menu01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { cn } from "@/lib/utils";
import { UserMenu } from "@/components/user-menu";

export default function Navbar() {
    const [scrolled, setScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 20);
        handleScroll();
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") setMobileMenuOpen(false);
        };
        if (mobileMenuOpen) window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [mobileMenuOpen]);

    return (
        <header
            className={cn(
                "fixed top-0 left-0 right-0 z-50 transition-all duration-300 border-b",
                scrolled
                    ? "bg-background/80 backdrop-blur-md border-border/50 shadow-sm py-3"
                    : "bg-transparent border-transparent py-5"
            )}
        >
            <div className="container mx-auto px-4 md:px-8 lg:px-12 xl:px-16 flex items-center justify-between">
                {/* Logo */}
                <Link to="/" className="flex items-center gap-3 group">
                    <div className="w-8 h-8 flex items-center justify-center relative transition-transform duration-300 group-hover:scale-105">
                        <img src="/logo192.png" alt="StreamHuddle Logo" className="w-full h-full object-contain rounded-md" />
                    </div>
                    <span className="font-mono font-bold text-sm tracking-widest uppercase">StreamHuddle</span>
                </Link>



                {/* Right side */}
                <div className="hidden md:flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <a aria-label="StreamHuddle on GitHub" href="https://github.com/evonera/streamhuddle" target="_blank" rel="noreferrer" className="flex items-center justify-center h-10 w-10 border border-border bg-transparent text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                            <HugeiconsIcon icon={GithubIcon} className="w-4 h-4" />
                        </a>

                    </div>
                    <Link to="/lists" className="flex items-center h-10 bg-transparent text-foreground font-mono font-bold tracking-widest uppercase px-4 text-xs hover:bg-muted transition-colors">
                        Lists
                    </Link>
                    <Link to="/discover" className="flex items-center h-10 bg-transparent text-foreground font-mono font-bold tracking-widest uppercase px-4 text-xs hover:bg-muted transition-colors">
                        Discover
                    </Link>
                    <Link to="/roster" className="flex items-center h-10 bg-primary text-primary-foreground font-mono font-bold tracking-widest uppercase px-6 text-xs hover:bg-primary/90 transition-colors active:scale-[0.96]">
                        Get Started
                    </Link>
                    <div className="pl-2 border-l border-border">
                        <UserMenu />
                    </div>
                </div>

                {/* Mobile Toggle */}
                <div className="flex md:hidden items-center gap-3">
                    <UserMenu />
                    <button
                        type="button"
                        aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                        aria-expanded={mobileMenuOpen}
                        aria-controls="mobile-navigation"
                        className="text-foreground p-2 rounded-md focus-visible:outline-2 focus-visible:outline-ring"
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                    >
                        {mobileMenuOpen ? <HugeiconsIcon icon={Cancel01Icon} className="w-6 h-6" /> : <HugeiconsIcon icon={Menu01Icon} className="w-6 h-6" />}
                    </button>
                </div>
            </div>

            {/* Mobile Menu */}
            {mobileMenuOpen && (
                <nav id="mobile-navigation" aria-label="Mobile navigation" className="md:hidden absolute top-full left-0 right-0 bg-background border-b border-border/50 shadow-lg p-4 flex flex-col gap-4 animate-fade-in-up">

                    <div className="flex items-center justify-center gap-8 p-4 border-t border-border/50 mt-2">
                        <a aria-label="StreamHuddle on GitHub" href="https://github.com/evonera/streamhuddle" className="text-muted-foreground hover:text-foreground"><HugeiconsIcon icon={GithubIcon} className="w-6 h-6" /></a>

                    </div>
                    <Link to="/lists" onClick={() => setMobileMenuOpen(false)} className="w-full text-center bg-muted text-foreground font-mono font-bold tracking-widest uppercase px-4 py-4 text-xs hover:bg-accent transition-colors mt-2">
                        Lists
                    </Link>
                    <Link to="/discover" onClick={() => setMobileMenuOpen(false)} className="w-full text-center bg-muted text-foreground font-mono font-bold tracking-widest uppercase px-4 py-4 text-xs hover:bg-accent transition-colors mt-2">
                        Discover
                    </Link>
                    <Link to="/roster" onClick={() => setMobileMenuOpen(false)} className="w-full text-center bg-primary text-primary-foreground font-mono font-bold tracking-widest uppercase px-4 py-4 text-xs hover:bg-primary/90 transition-colors active:scale-[0.96] mt-2">
                        Get Started
                    </Link>
                </nav>
            )}
        </header>
    );
}
