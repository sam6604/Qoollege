import type { University } from "@/types/university";

interface StudentCostsProps {
  university: University;
}

export function StudentCosts({ university }: StudentCostsProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="mt-6">
      <h3 className="text-lg font-medium mb-3">Student Costs</h3>
      <div className="space-y-2">
        <div className="flex justify-between">
          <span className="text-muted-foreground">In-State Tuition</span>
          <span className="font-medium">
            {formatCurrency(university.financialData.inStateTuition)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Out-of-State Tuition</span>
          <span className="font-medium">
            {formatCurrency(university.financialData.outOfStateTuition)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Average Financial Aid</span>
          <span className="font-medium">
            {formatCurrency(university.financialData.avgFinancialAid)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">On-Campus Living</span>
          <span className="font-medium">
            {formatCurrency(university.financialData.costOfLiving.onCampus)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Off-Campus Living</span>
          <span className="font-medium">
            {formatCurrency(university.financialData.costOfLiving.offCampus)}
          </span>
        </div>
      </div>
    </div>
  );
}
