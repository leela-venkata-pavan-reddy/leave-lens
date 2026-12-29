/** The home page for a signed-in person: their remaining leave for the year, per leave type. */
import { useQuery } from "@tanstack/react-query";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/layout/Section";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { useUser } from "@/lib/auth";

interface Balance {
  leaveType: "annual" | "sick" | "personal";
  entitlement: number;
  used: number;
  remaining: number;
}

interface BalancesResponse {
  year: number;
  balances: Balance[];
}

const LABELS: Record<Balance["leaveType"], string> = {
  annual: "Annual leave",
  sick: "Sick leave",
  personal: "Personal days",
};

async function fetchBalances(): Promise<BalancesResponse> {
  const res = await fetch("/api/balances");
  if (!res.ok) throw new Error("We could not load your leave balance.");
  return res.json();
}

const Dashboard = () => {
  const user = useUser();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["balances"],
    queryFn: fetchBalances,
  });

  if (!user) return null;

  return (
    <PageContainer>
      <PageHeader
        title={`Welcome, ${user.name.split(" ")[0]}`}
        description={`${user.teamName} team · ${user.role === "manager" ? "Manager" : "Member"}`}
      />
      <Section title={data ? `Your leave balance for ${data.year}` : "Your leave balance"}>
        {isLoading ? (
          <LoadingState variant="cards" count={3} />
        ) : isError ? (
          <ErrorState message="We could not load your leave balance." onRetry={() => refetch()} />
        ) : !data || data.balances.length === 0 ? (
          <EmptyState title="No leave balance yet" description="Your leave balance will appear here once it is set up." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {data.balances.map((balance) => (
              <Card key={balance.leaveType} className="shadow-none">
                <CardHeader className="pb-2">
                  <CardDescription>{LABELS[balance.leaveType]}</CardDescription>
                  <CardTitle className="text-3xl font-bold text-[var(--text-default)]">
                    {balance.remaining} {balance.remaining === 1 ? "day" : "days"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    remaining of {balance.entitlement} · {balance.used} used
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </Section>
    </PageContainer>
  );
};

export default Dashboard;
