// Interface for representing a page in the app
export interface AppPage {
  /**
   * The route path for the page (e.g. '/profile')
   */
  path: string;
  /**
   * The display name of the page (e.g. 'Profile')
   */
  name: string;
  /**
   * The React component to render for this page
   */
  pageRoot: React.ReactNode;
  /**
   * Optional icon for the page (for use in navbars, etc.)
   */
  icon?: React.ReactNode;
  /**
   * Whether the page should be shown in the navigation bar
   */
  showInNav?: boolean;
  /**
   * Optional description of the page
   */
  description?: string;
}
