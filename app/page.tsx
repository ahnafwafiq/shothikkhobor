"use client";
import { Container, SegmentedControl } from "@mantine/core";
import { MainHeading } from "@Components/Typography/MainHeading";
import { NewsCheckerInput } from "@/Components/NewsCheckerInput";
import { FiActivity, FiBookOpen, FiCheckCircle } from "react-icons/fi";
import styles from "./page.module.css";
import { useEffect, useRef, useState } from "react";

export default function Home() {
    const [searchType, setSearchType] = useState<"factCheck" | "biasCheck">("biasCheck");
    const [isInputBusy, setInputBusy] = useState(false);
    const [storyVisible, setStoryVisible] = useState(false);
    const storyRef = useRef<HTMLElement>(null);

    useEffect(() => {
        const story = storyRef.current;
        if (!story) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setStoryVisible(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.12 },
        );

        observer.observe(story);
        return () => observer.disconnect();
    }, []);

    return (
        <>
            <Container className={styles.main}>
                <MainHeading />
                <SegmentedControl
                    value={searchType}
                    onChange={setSearchType}
                    disabled={isInputBusy}
                    data={[
                        { label: "Compare Bias", value: "biasCheck" },
                        { label: "Fact Checker", value: "factCheck" },
                    ]}
                />
                <NewsCheckerInput mode={searchType} onBusyChange={setInputBusy} />
            </Container>
            <section
                ref={storyRef}
                className={styles.story}
                data-visible={storyVisible}
                aria-labelledby="story-title"
            >
                <Container size="lg" className={styles.storyContent}>
                    <div className={styles.storyGrid}>
                        <div className={styles.storyIntro}>
                            <p className={styles.storyEyebrow}>
                                <span className={styles.eyebrowSpark} aria-hidden="true" />A clearer
                                lens on the news
                            </p>
                            <h2 id="story-title" className={styles.storyTitle}>
                                Read the story
                                <br />
                                <span>From every angle.</span>
                            </h2>
                            <p className={styles.storyLead}>
                                Shothik Khobor checks claims, maps how outlets frame a story, and
                                brings different reporting into one clear view—so you can make up
                                your own mind.
                            </p>
                            <div className={styles.storyPromise}>
                                <span className={styles.promisePulse} aria-hidden="true" />
                                More context. Less guesswork.
                            </div>
                        </div>

                        <div className={styles.storyArtwork} aria-hidden="true">
                            <div className={styles.artOrbit}>
                                <span className={styles.orbitDot} />
                            </div>
                            <div className={`${styles.floatNote} ${styles.factNote}`}>
                                <FiCheckCircle />
                                <span>Claim checked</span>
                            </div>
                            <div className={styles.newsCard}>
                                <div className={styles.newsCardTop}>
                                    <span className={styles.liveLabel}>
                                        <span />
                                        SHOTHIK KHOBOR REPORT
                                    </span>
                                </div>
                                <p className={styles.newsCardHeadline}>
                                    Minimum wage protests driving millions of dollars worth of
                                    investment away from our garments industry
                                </p>
                                <div className={styles.coverageList}>
                                    <div className={styles.coverageRow}>
                                        <span className={styles.coverageMarkA} />
                                        <span>Corporate failure</span>
                                        <i className={styles.coverageLineA} />
                                    </div>
                                    <div className={styles.coverageRow}>
                                        <span className={styles.coverageMarkN} />
                                        <span>Neutral</span>
                                        <i className={styles.coverageLineN} />
                                    </div>
                                    <div className={styles.coverageRow}>
                                        <span className={styles.coverageMarkB} />
                                        <span>Outside intervention</span>
                                        <i className={styles.coverageLineB} />
                                    </div>
                                </div>
                                <div className={styles.spectrumLabel}>
                                    <span>MORE CONTEXT</span>
                                    <span>ONE CLEARER VIEW</span>
                                </div>
                                <div className={styles.spectrumTrack}>
                                    <span className={styles.spectrumA} />
                                    <span className={styles.spectrumN} />
                                    <span className={styles.spectrumB} />
                                    <span className={styles.spectrumMarker} />
                                </div>
                            </div>
                            <div className={`${styles.floatNote} ${styles.coverageNote}`}>
                                <FiActivity />
                                <span>Every angle, mapped</span>
                            </div>
                        </div>
                    </div>

                    <div className={styles.storyFeatures}>
                        <article className={styles.featureCard}>
                            <div className={styles.featureIcon}>
                                <FiCheckCircle aria-hidden="true" />
                            </div>
                            <p className={styles.featureIndex}>01 / CHECK</p>
                            <h3>Question the claim.</h3>
                            <p>Follow a headline into the reporting and evidence behind it.</p>
                        </article>
                        <article className={styles.featureCard}>
                            <div className={styles.featureIcon}>
                                <FiActivity aria-hidden="true" />
                            </div>
                            <p className={styles.featureIndex}>02 / COMPARE</p>
                            <h3>Find the full spectrum.</h3>
                            <p>See how coverage leans, where it meets, and what sits in between.</p>
                        </article>
                        <article className={styles.featureCard}>
                            <div className={styles.featureIcon}>
                                <FiBookOpen aria-hidden="true" />
                            </div>
                            <p className={styles.featureIndex}>03 / EXPLORE</p>
                            <h3>Keep your curiosity.</h3>
                            <p>Explore the articles behind a report and decide what rings true.</p>
                        </article>
                    </div>
                    <p className={styles.storyFooter}>A better-informed you is the point.</p>
                </Container>
            </section>
        </>
    );
}
