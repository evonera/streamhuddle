import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import Container from './container';
import Heading from './heading';
import SubHeading from './subheading';
import { motion, type Variants } from 'motion/react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { channelInputToStreamsParam, MAX_GRID_STREAMS } from '@/lib/streams-param';
import BgFrame from './bg-frame';

export default function Hero() {
    const navigate = useNavigate();
    const [channels, setChannels] = useState('');
    const [inputError, setInputError] = useState<string | null>(null);

    const handleWatch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!channels.trim()) {
            void navigate({ to: '/roster' });
            return;
        }
        const streams = channelInputToStreamsParam(channels);
        if (!streams) {
            setInputError('Enter a channel name or a Twitch, Kick, or YouTube link.');
            return;
        }
        void navigate({ to: '/roster', search: { streams } });
    };

    // The wrapper only staggers its children: fading it would hide the
    // heading too and delay LCP.
    const containerVariants: Variants = {
        hidden: {},
        visible: {
            transition: {
                staggerChildren: 0.12,
                delayChildren: 0.15,
            },
        },
    };

    const itemVariants: Variants = {
        hidden: { opacity: 0, y: 20 },
        visible: {
            opacity: 1,
            y: 0,
            transition: { duration: 0.9, ease: [0.16, 1, 0.3, 1] },
        },
    };

    const glowVariants: Variants = {
        hidden: { opacity: 0, scale: 0.8 },
        visible: {
            opacity: 1,
            scale: 1,
            transition: { duration: 1.4, ease: [0.16, 1, 0.3, 1], delay: 0.3 },
        },
    };

    return (
        <section className="relative flex min-h-screen w-full flex-col justify-center overflow-x-hidden pt-32 pb-24 font-mono">
            {/* Background Dot Grid */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-size-[24px_24px]" />

            {/* Ambient Glow behind heading */}
            <motion.div
                className="pointer-events-none absolute top-1/2 left-1/2 h-[400px] w-[600px] -translate-x-1/2 translate-y-[-60%] rounded-full"
                style={{
                    background:
                        'radial-gradient(ellipse at center, rgba(163,255,18,0.06) 0%, rgba(163,255,18,0.02) 40%, transparent 70%)',
                }}
                variants={glowVariants}
                initial="hidden"
                animate="visible"
            />

            {/* Decorative Technical Borders */}
            <div className="absolute top-24 right-0 left-0 hidden h-px bg-white/5 lg:block" />
            <div className="absolute right-0 bottom-24 left-0 hidden h-px bg-white/5 lg:block" />
            <div className="absolute top-0 bottom-0 left-8 hidden w-px bg-white/5 md:left-16 lg:block" />
            <div className="absolute top-0 right-8 bottom-0 hidden w-px bg-white/5 md:right-16 lg:block" />

            {/* Crosshairs at intersections */}
            <div className="absolute top-24 left-8 hidden h-4 w-4 -translate-x-1/2 -translate-y-1/2 md:left-16 lg:block">
                <div className="bg-primary/50 absolute top-1/2 right-0 left-0 h-px" />
                <div className="bg-primary/50 absolute top-0 bottom-0 left-1/2 w-px" />
            </div>
            <div className="absolute top-24 right-8 hidden h-4 w-4 translate-x-1/2 -translate-y-1/2 md:right-16 lg:block">
                <div className="absolute top-1/2 right-0 left-0 h-px bg-white/20" />
                <div className="absolute top-0 bottom-0 left-1/2 w-px bg-white/20" />
            </div>
            <div className="absolute bottom-24 left-8 hidden h-4 w-4 -translate-x-1/2 translate-y-1/2 md:left-16 lg:block">
                <div className="absolute top-1/2 right-0 left-0 h-px bg-white/20" />
                <div className="absolute top-0 bottom-0 left-1/2 w-px bg-white/20" />
            </div>
            <div className="absolute right-8 bottom-24 hidden h-4 w-4 translate-x-1/2 translate-y-1/2 md:right-16 lg:block">
                <div className="absolute top-1/2 right-0 left-0 h-px bg-white/20" />
                <div className="absolute top-0 bottom-0 left-1/2 w-px bg-white/20" />
            </div>

            {/* Abstract Background Concentric Circles (Left Edge) */}
            <div className="pointer-events-none absolute top-1/2 left-0 flex h-[800px] w-[800px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/5 opacity-30">
                <div className="flex h-[600px] w-[600px] items-center justify-center rounded-full border border-dashed border-white/10">
                    <div className="flex h-[400px] w-[400px] items-center justify-center rounded-full border border-white/5">
                        <div className="h-[200px] w-[200px] rounded-full border border-dashed border-white/5" />
                    </div>
                </div>
            </div>

            <Container className="relative z-10 flex flex-1 flex-col justify-center">
                {/* Center-aligned Hero Content */}
                <motion.div
                    className="mx-auto flex max-w-4xl flex-col items-center text-center"
                    variants={containerVariants}
                    initial="hidden"
                    animate="visible"
                >
                    {/* Badge */}
                    <motion.div
                        variants={itemVariants}
                        className="text-primary mb-10 inline-flex items-center gap-2 border border-white/10 bg-white/3 px-4 py-1.5 text-xs font-bold tracking-widest uppercase backdrop-blur-sm"
                    >
                        Open Source &mdash; Free to Watch
                    </motion.div>

                    {/* Heading and subheading render without an entrance fade so the
                        LCP text paints with the server HTML. */}
                    <Heading
                        as="h1"
                        variant="big"
                        className="text-foreground mb-6 font-sans leading-[0.95] text-balance"
                    >
                        Watch Multiple Twitch, Kick &amp; YouTube Streams at Once
                    </Heading>

                    <SubHeading variant="big" className="mb-10 max-w-2xl text-pretty">
                        Paste channel names or links to open them side by side in one grid. Save the layout as a StreamList and share it with your community.
                    </SubHeading>

                    {/* Instant-watch box: the tool itself, above the fold */}
                    <motion.form
                        variants={itemVariants}
                        onSubmit={handleWatch}
                        className="w-full max-w-2xl"
                        noValidate
                    >
                        <label htmlFor="hero-channels" className="sr-only">
                            Channel names or stream links
                        </label>
                        <div className="flex flex-col gap-3 sm:flex-row">
                            <Input
                                id="hero-channels"
                                value={channels}
                                onChange={(e) => {
                                    setChannels(e.target.value)
                                    if (inputError) setInputError(null)
                                }}
                                placeholder="xqc, kick:adinross, twitch.tv/shroud"
                                autoComplete="off"
                                spellCheck={false}
                                aria-invalid={inputError ? true : undefined}
                                aria-describedby="hero-channels-hint"
                                className="h-12 flex-1 rounded-none border-white/10 bg-white/3 px-4 font-mono text-sm"
                            />
                            <Button
                                type="submit"
                                className="group h-12 rounded-none px-8 font-bold"
                            >
                                Watch now
                                <HugeiconsIcon icon={ArrowUpRight01Icon} className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                            </Button>
                        </div>
                        <p
                            id="hero-channels-hint"
                            role={inputError ? "alert" : undefined}
                            className={inputError ? "text-destructive mt-3 text-xs" : "text-muted-foreground mt-3 text-xs tracking-wider uppercase"}
                        >
                            {inputError ?? `Free · No sign-in · Up to ${MAX_GRID_STREAMS} streams · Twitch, Kick, YouTube`}
                        </p>
                    </motion.form>

                    <motion.div variants={itemVariants} className="mt-6">
                        <Link
                            to="/discover"
                            className="text-muted-foreground hover:text-foreground text-sm font-bold underline-offset-4 transition-colors hover:underline"
                        >
                            Or browse community StreamLists →
                        </Link>
                    </motion.div>

                    {/* Social proof strip */}
                    <motion.div
                        variants={itemVariants}
                        className="mt-16 flex flex-col items-center gap-4"
                    >
                        <div className="flex items-center gap-3 font-mono text-xs tracking-widest text-white/40 uppercase">
                            <span className="h-px w-8 bg-white/10" />
                            Watch any stream. Any platform. All at once.
                            <span className="h-px w-8 bg-white/10" />
                        </div>
                        <motion.div
                            className="flex flex-wrap justify-center items-center gap-4 sm:gap-6"
                            variants={{
                                hidden: {},
                                visible: {
                                    transition: {
                                        staggerChildren: 0.1,
                                        delayChildren: 0.3,
                                    },
                                },
                            }}
                        >
                            {['Twitch', 'Kick', 'YouTube', 'Open source', 'Free to watch'].map(
                                (stat) => (
                                    <motion.div
                                        key={stat}
                                        variants={{
                                            hidden: { opacity: 0, y: 12, filter: 'blur(4px)' },
                                            visible: {
                                                opacity: 1,
                                                y: 0,
                                                filter: 'blur(0px)',
                                                transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
                                            },
                                        }}
                                        className="border border-white/5 bg-white/2 px-4 py-2 text-xs font-bold tracking-wider text-white/60 uppercase"
                                    >
                                        {stat}
                                    </motion.div>
                                ),
                            )}
                        </motion.div>
                    </motion.div>
                </motion.div>

                {/* Image Showcase */}
                <motion.div
                    className="pointer-events-none relative mx-auto mt-32 flex w-full max-w-5xl items-center justify-center px-4"
                    initial="hidden"
                    animate="visible"
                    variants={{
                        hidden: {},
                        visible: {
                            transition: {
                                delayChildren: 0.8,
                            },
                        },
                    }}
                >
                    <motion.div
                        className="pointer-events-auto shadow-2xl w-full rounded-2xl"
                        variants={{
                            hidden: { opacity: 0, y: 12, filter: 'blur(4px)' },
                            visible: {
                                opacity: 1,
                                y: 0,
                                filter: 'blur(0px)',
                                transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] },
                            },
                        }}
                        whileHover={{
                            scale: 1.02,
                            zIndex: 50,
                            transition: { duration: 0.4 },
                        }}
                    >
                        <BgFrame
                            imageUrl="/hero/2.jpg"
                            alt="StreamHuddle grid showing several live streams playing side by side"
                            width={1376}
                            height={768}
                            className="bg-background w-full border-white/10 shadow-2xl overflow-hidden"
                        />
                    </motion.div>
                </motion.div>
            </Container>
        </section>
    );
}
