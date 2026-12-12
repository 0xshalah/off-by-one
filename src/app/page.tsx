import ExperienceHome from "@/components/ExperienceHome";

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const judge = params.judge;
  const judgeMode = Array.isArray(judge) ? judge.includes("1") : judge === "1";

  return <ExperienceHome judgeMode={judgeMode} />;
}
