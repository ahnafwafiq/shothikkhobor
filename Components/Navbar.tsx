"use client";
import { Group } from "@mantine/core";
import Image from "next/image";
import { ThemeToggle } from "./ThemeToggle";
import logoSvg from "@/public/shothik-khobor-logo.svg";
import { Text } from "@mantine/core";
import Link from "next/link";

export default function Navbar() {
    return (
        <Group justify="space-between" p="md" align="center">
            <Link href="/">
                <Group gap="xs" wrap="nowrap">
                    <Image src={logoSvg} alt="Shothik Khobor" width={40} height={40} />
                    <Text visibleFrom="sm" fw={700} aria-hidden="true">
                        Shothik Khobor
                    </Text>
                </Group>
            </Link>
            <Group>
                <ThemeToggle />
            </Group>
        </Group>
    );
}
