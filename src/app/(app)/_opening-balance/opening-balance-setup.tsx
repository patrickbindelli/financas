import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CalendarDate } from "@/lib/dates/dates";

import { OpeningBalanceForm } from "./opening-balance-form";

/** Shown in place of everything else until the Opening balance is set. */
export function OpeningBalanceSetup({ today }: { today: CalendarDate }) {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Antes de começar: o saldo inicial</CardTitle>
        <CardDescription>
          Quanto havia na conta conjunta no dia em que vocês começaram a usar o app? O que
          aconteceu antes dessa data já está nesse valor e não precisa ser lançado.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <OpeningBalanceForm today={today} />
      </CardContent>
    </Card>
  );
}
