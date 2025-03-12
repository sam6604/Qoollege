interface SearchResultProps {
  programName: string;
  graduationRate?: number;
}

export function SearchResult({
  programName,
  graduationRate,
}: SearchResultProps) {
  return (
    <div className="p-3 flex justify-between items-center">
      <div>
        <h4 className="font-medium">{programName}</h4>
        {graduationRate && (
          <p className="text-sm text-muted-foreground">
            Graduation rate: {graduationRate}%
          </p>
        )}
      </div>
    </div>
  );
}
