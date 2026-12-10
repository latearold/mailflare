"use client";

import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { useLanguage } from "@/components/language-provider";
import { Button } from "@/components/ui/button";
import { useHomeAuth } from "./home-auth";

export function HomeHeroActions() {
	const { t } = useLanguage();
	const hasUser = !!useHomeAuth();

	return (
		<div className="mt-8 flex flex-col gap-3 sm:flex-row">
			{/* Only the administrator creates accounts, so a visitor is offered sign-in. On a new installation
			    /login leads to the first-run setup. */}
			<Button size="lg" asChild className="rounded-full px-6">
				<Link href={hasUser ? "/inbox" : "/login"}>
					{hasUser ? t("home.openDashboard") : t("home.logIn")}
					<ArrowRight className="h-4 w-4" />
				</Link>
			</Button>
			{hasUser && (
				<Button size="lg" variant="outline" asChild className="rounded-full border-neutral-200 bg-white px-6">
					<Link href="/inbox">{t("home.viewInbox")}</Link>
				</Button>
			)}
		</div>
	);
}
