import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ProfileSettings } from '@/components/settings/ProfileSettings';
import { HouseholdSettings } from '@/components/settings/HouseholdSettings';
import { CategoriesSettings } from '@/components/settings/CategoriesSettings';
import { AccountsSettings } from '@/components/settings/AccountsSettings';
import { NotificationsSettings } from '@/components/settings/NotificationsSettings';
import { MemberPermissions } from '@/components/settings/MemberPermissions';
import { User, Home, Tags, Bell, CreditCard, Shield } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { useAuth } from '@/contexts/AuthContext';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('profile');
  const { isParentOrAdmin } = usePermissions();
  const { isAdmin } = useAuth();

export default function Settings() {
  const [activeTab, setActiveTab] = useState('profile');
  const { isParentOrAdmin } = usePermissions();

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Configurações</h1>
          <p className="text-muted-foreground">Gerencie sua conta e preferências</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className={`grid w-full ${isParentOrAdmin ? 'grid-cols-3 lg:grid-cols-6' : 'grid-cols-3 lg:grid-cols-5'}`}>
            <TabsTrigger value="profile" className="flex items-center gap-2">
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">Perfil</span>
            </TabsTrigger>
            <TabsTrigger value="household" className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              <span className="hidden sm:inline">Família</span>
            </TabsTrigger>
            {isParentOrAdmin && (
              <TabsTrigger value="permissions" className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                <span className="hidden sm:inline">Permissões</span>
              </TabsTrigger>
            )}
            <TabsTrigger value="accounts" className="flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              <span className="hidden sm:inline">Contas</span>
            </TabsTrigger>
            <TabsTrigger value="categories" className="flex items-center gap-2">
              <Tags className="h-4 w-4" />
              <span className="hidden sm:inline">Categorias</span>
            </TabsTrigger>
            <TabsTrigger value="notifications" className="flex items-center gap-2">
              <Bell className="h-4 w-4" />
              <span className="hidden sm:inline">Notificações</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <ProfileSettings />
          </TabsContent>
          <TabsContent value="household">
            <HouseholdSettings />
          </TabsContent>
          {isParentOrAdmin && (
            <TabsContent value="permissions">
              <MemberPermissions />
            </TabsContent>
          )}
          <TabsContent value="accounts">
            <AccountsSettings />
          </TabsContent>
          <TabsContent value="categories">
            <CategoriesSettings />
          </TabsContent>
          <TabsContent value="notifications">
            <NotificationsSettings />
          </TabsContent>
        </Tabs>

        {isAdmin && (
          <div className="pt-8 pb-2 flex justify-center">
            <Link
              to="/admin"
              className="text-xs text-muted-foreground/60 hover:text-muted-foreground transition-colors"
            >
              Admin
            </Link>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
