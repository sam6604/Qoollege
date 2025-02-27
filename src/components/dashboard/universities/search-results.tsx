interface SearchResultProps {
    programName: string
    graduationRate: number
  }
  
  export function SearchResult({ programName, graduationRate }: SearchResultProps) {
    return (
      <div className="flex items-center justify-between p-4 border-b hover:bg-gray-50 transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-primary"></div>
          <span className="text-sm md:text-base">{programName}</span>
        </div>
        {/* <div className="text-right">
          <div className="text-emerald-500 font-medium text-sm md:text-base">{graduationRate}%</div>
          <div className="text-xs text-muted-foreground">GRADUATION RATE</div>
        </div> */}
      </div>
    )
  }
  
  