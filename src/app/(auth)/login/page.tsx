import { authPageMetadata } from "../auth-metadata";
import { SignInPage } from "./sign-in-page";

export const dynamic = "force-dynamic";

export const generateMetadata = () => authPageMetadata("auth.signIn");

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ add?: string }> }) {
	const adding = (await searchParams).add === "1";
	return <SignInPage adding={adding} />;
}
