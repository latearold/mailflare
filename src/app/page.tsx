import { authPageMetadata } from "./(auth)/auth-metadata";
import { SignInPage } from "./(auth)/login/sign-in-page";

export const dynamic = "force-dynamic";

// The root is the sign-in screen and nothing else: a visitor is not told what this installation is or does.
export const generateMetadata = () => authPageMetadata("auth.signIn");

export default function HomePage() {
	return <SignInPage />;
}
