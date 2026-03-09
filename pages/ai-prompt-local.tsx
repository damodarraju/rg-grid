import type { GetServerSideProps } from "next";

export const getServerSideProps: GetServerSideProps = async () => ({
  redirect: {
    destination: "/ai-prompt-demo",
    permanent: false,
  },
});

export default function AIPromptLocalRedirectPage() {
  return null;
}
