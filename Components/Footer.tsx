import Image from "next/image";
import Link from "next/link";
import { FaFacebookF, FaGithub, FaInstagram, FaWhatsapp } from "react-icons/fa";
import { FiArrowUpRight, FiMail, FiStar } from "react-icons/fi";
import logoSvg from "@/public/shothik-khobor-logo.svg";
import styles from "./Footer.module.css";

const socialLinks = [
    { label: "Instagram", href: "https://instagram.com/ahnafwafiq", Icon: FaInstagram },
    { label: "Facebook", href: "https://facebook.com/ahnafwafiq66", Icon: FaFacebookF },
    { label: "GitHub", href: "https://github.com/ahnafwafiq", Icon: FaGithub },
];

export default function Footer() {
    return (
        <footer className={styles.footer}>
            <div className={styles.ambient} aria-hidden="true" />
            <div className={styles.inner}>
                <div className={styles.grid}>
                    <div className={styles.identity}>
                        <Link className={styles.brand} href="/">
                            <Image src={logoSvg} alt="" width={48} height={48} />
                            <span>
                                <strong>Shothik Khobor</strong>
                                <small>News, with more context.</small>
                            </span>
                        </Link>

                        <div className={styles.about}>
                            <h2>About the app</h2>
                            <p>
                                Developed by Ahnaf Wafiq{" "}
                                <a
                                    href="https://instagram.com/ahnafwafiq"
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    (@ahnafwafiq)
                                </a>{" "}
                                for showcase at the ACC Carnival&apos;s Project Display
                                (Non-mechanical) segment.
                            </p>
                        </div>

                        <a
                            className={styles.starLink}
                            href="https://github.com/ahnafwafiq/shothikkhobor"
                            target="_blank"
                            rel="noreferrer"
                        >
                            <FiStar aria-hidden="true" />
                            <span>Star the project on GitHub</span>
                            <FiArrowUpRight aria-hidden="true" />
                        </a>
                    </div>

                    <div className={styles.column}>
                        <h2>Say hello</h2>
                        <p>Questions or comments?</p>
                        <a className={styles.emailLink} href="mailto:ahnafwafiq1@gmail.com">
                            <FiMail aria-hidden="true" />
                            ahnafwafiq1@gmail.com
                        </a>
                        <a className={styles.emailLink} href="https://wa.me/ahnafwafiq">
                            <FaWhatsapp aria-hidden="true" />
                            @ahnafwafiq
                        </a>
                    </div>

                    <nav className={styles.column} aria-label="Legal information">
                        <h2>Legal</h2>
                        <Link href="/policies/terms">Terms &amp; Conditions</Link>
                        <Link href="/policies/privacy">Privacy Policy</Link>
                    </nav>

                    <div className={styles.column}>
                        <h2>Find me around</h2>
                        <div className={styles.socials}>
                            {socialLinks.map(({ label, href, Icon }) => (
                                <a
                                    key={label}
                                    href={href}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label={label}
                                >
                                    <Icon aria-hidden="true" />
                                    <span>{label}</span>
                                    <FiArrowUpRight
                                        className={styles.socialArrow}
                                        aria-hidden="true"
                                    />
                                </a>
                            ))}
                        </div>
                    </div>
                </div>

                <div className={styles.bottom}>
                    <span>Copyright © 2026 Shothik Khobor. All Rights Reserved.</span>
                    <span className={styles.bottomMark}>
                        Shothik Khobor <span>✦</span>
                    </span>
                </div>
            </div>
        </footer>
    );
}
