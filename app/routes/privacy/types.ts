// what the route module hands each language's page. the two facts are the deployment's, read by
// the loader; the date is the page's own, formatted for the language it is read in
export interface PrivacyProps {
  controller: { name: string; address: string } | null;
  analytics: boolean;
  changed: string;
}
