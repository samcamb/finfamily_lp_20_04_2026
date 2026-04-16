import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Plane, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Milhas() {
  return (
    <AppLayout>
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center space-y-4">
            <div className="mx-auto h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Plane className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold">Controle de Milhas</h1>
            <p className="text-muted-foreground">
              Estamos preparando algo especial para você acompanhar e maximizar suas milhas de cartão de crédito.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <Sparkles className="h-4 w-4 text-[#d4af50]" />
              <Badge variant="outline" className="bg-[#d4af50]/10 text-[#d4af50] border-[#d4af50]/30">
                Em breve · Plano Private
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
