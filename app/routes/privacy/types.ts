// what the route module hands each language's page: two facts of the deployment's, read by the
// loader, and the page's own date, formatted for the language it is read in
export interface PrivacyProps {
  controller: { name: string; address: string } | null;
  analytics: boolean;
  changed: string;
}
