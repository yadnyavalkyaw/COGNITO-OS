"use client";

import { Search, Bell, User } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useCognitoStore } from "@/stores/cognito-store";
import { useState } from "react";

export function TopBar() {
  const [searchQuery, setSearchQuery] = useState("");
  const searchConcepts = useCognitoStore((s) => s.searchConcepts);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      const results = await searchConcepts(searchQuery.trim());
      console.log("Search results:", results);
    }
  };

  return (
    <header className="h-16 border-b border-border bg-card/50 backdrop-blur-lg flex items-center justify-between px-4 lg:px-6">
      {/* Search - Hidden on very small screens, show on sm+ */}
      <form onSubmit={handleSearch} className="hidden sm:flex items-center gap-2 flex-1 max-w-md ml-12 lg:ml-0">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search concepts, content..."
            className="pl-10 bg-muted/50 border-0 rounded-[10px]"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </form>

      {/* Mobile spacer */}
      <div className="sm:hidden flex-1" />

      {/* Actions */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="relative rounded-[10px]">
          <Bell className="w-5 h-5" />
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-mastery-low rounded-full" />
        </Button>
        <Button variant="ghost" size="icon" className="rounded-[10px]">
          <User className="w-5 h-5" />
        </Button>
      </div>
    </header>
  );
}
