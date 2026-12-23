export interface MenuItem {
  id: string;
  label: string;
  target: string;
  order: number;
  visible: boolean;
  isSystem?: boolean;
}

export interface HeaderConfig {
  storeName: string;
  logoUrl: string;
  logoMobileUrl?: string;
  logoAlt: string;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  secondaryAccentColor: string;
  announcementText: string;
  menuItems: MenuItem[];
}

export interface HeroBanner {
  id: string;
  slotLabel: string;
  imageUrl: string;
  mobileImageUrl?: string;
  altText: string;
  title: string;
  description: string;
  buttonText: string;
  targetUrl: string;
  openInNewTab?: boolean;
  displayOrder: number;
  active: boolean;
  isDemo: boolean;
}

export interface HeroSliderSettings {
  autoplay: boolean;
  intervalMs: number;
  showArrows: boolean;
  showDots: boolean;
  showPauseButton: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  viewMoreButtonText: string;
  displayOrder: number;
  showOnHome: boolean;
  active: boolean;
  seoTitle: string;
  seoDescription: string;
  isDemo: boolean;
}

export type ProductButtonType = 'checkout' | 'whatsapp';

export interface Product {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  imageUrl: string;
  mobileImageUrl?: string;
  imageAlt: string;
  shortDescription: string;
  fullDescription: string;
  price: string;
  priceCents?: number;
  stock?: number;
  buttonText: string;
  buttonType: ProductButtonType;
  destinationUrl: string;
  whatsappMessage: string;
  active: boolean;
  displayOrder: number;
  seoTitle: string;
  seoDescription: string;
  isDemo: boolean;
}

export interface SecondaryBanner {
  id: string;
  slotLabel: string;
  imageUrl: string;
  mobileImageUrl?: string;
  altText: string;
  targetUrl: string;
  openInNewTab?: boolean;
  displayOrder: number;
  active: boolean;
  isDemo: boolean;
}

export type BlogPostStatus = 'published' | 'draft';

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  coverImageUrl: string;
  coverMobileImageUrl?: string;
  coverImageAlt: string;
  homeImageUrl?: string;
  homeMobileImageUrl?: string;
  summary: string;
  content: string;
  publishedAt: string;
  status: BlogPostStatus;
  seoTitle: string;
  seoDescription: string;
  isDemo: boolean;
}

export interface ArtistProfile {
  photoUrl: string;
  photoMobileUrl?: string;
  photoAlt: string;
  title: string;
  subtitle: string;
  biography: string;
  history: string;
  creativeProcess: string;
  additionalText: string;
  showOnHome: boolean;
  seoTitle: string;
  seoDescription: string;
  isDemo: boolean;
}

export interface SocialLink {
  id: string;
  platform: string;
  label: string;
  url: string;
  active: boolean;
}

export interface ContactConfig {
  address: string;
  phone: string;
  email: string;
  whatsappNumber: string;
  whatsappMessage: string;
  whatsappButtonText: string;
  businessHours: string;
  socialLinks: SocialLink[];
  seoTitle: string;
  seoDescription: string;
}

export type FooterSectionKey = 'brand' | 'navigation' | 'contact' | 'social';

export interface FooterNavLink {
  id: string;
  label: string;
  target: string;
  order: number;
  visible: boolean;
}

export interface FooterConfig {
  logoUrl: string;
  logoMobileUrl?: string;
  logoAlt: string;
  showLogo: boolean;
  showAddress: boolean;
  showPhone: boolean;
  showEmail: boolean;
  showWhatsapp: boolean;
  showNavigation: boolean;
  showSocialLinks: boolean;
  sectionOrder: FooterSectionKey[];
  navigationLinks: FooterNavLink[];
  copyrightText: string;
  customNote: string;
}

export interface GeneralSettings {
  globalSeoTitle: string;
  globalSeoDescription: string;
  defaultWhatsappNumber: string;
  defaultWhatsappTemplate: string;
  homeProductsPerCategory: number;
  homeBlogPostsCount: number;
  itemsPerCategoryPage: number;
  blogSeoTitle: string;
  blogSeoDescription: string;
}

export interface SiteTexts {
  homeBlogTitle: string;
  homeBlogSubtitle: string;
  homeBlogViewAllButton: string;
  homeBlogReadMoreLink: string;
  homeAboutButtonText: string;
  homeContactTitle: string;
  homeContactSubtitle: string;
  homeContactButtonText: string;
  blogPageTitle: string;
  blogPageSubtitle: string;
  blogCardButtonText: string;
  blogBackButtonText: string;
  blogShareButtonText: string;
  aboutHistoryTitle: string;
  aboutProcessTitle: string;
  aboutAdditionalTitle: string;
  aboutPrimaryButtonText: string;
  aboutSecondaryButtonText: string;
  contactPageTitle: string;
  contactPageSubtitle: string;
  contactInfoTitle: string;
  contactSocialTitle: string;
  contactFormTitle: string;
  contactFormSubtitle: string;
  contactFormSubmitText: string;
  priceOnRequestShort: string;
  priceOnRequestDetail: string;
  priceLabel: string;
  shareProductButtonText: string;
  relatedProductsPrefix: string;
  categorySearchPlaceholderPrefix: string;
  categoryLoadMoreButton: string;
  categoryItemSingular: string;
  categoryItemPlural: string;
  footerNavigationTitle: string;
  footerContactTitle: string;
  footerSocialTitle: string;
  footerAdminLinkText: string;
}

export interface StoreData {
  header: HeaderConfig;
  heroBanners: HeroBanner[];
  heroSlider: HeroSliderSettings;
  categories: Category[];
  products: Product[];
  secondaryBanners: SecondaryBanner[];
  blogPosts: BlogPost[];
  artist: ArtistProfile;
  contact: ContactConfig;
  footer: FooterConfig;
  settings: GeneralSettings;
  siteTexts?: SiteTexts;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export type OrderStatus = 'pendente' | 'confirmado' | 'cancelado';

export interface OrderItem {
  productId: string;
  productName: string;
  slug: string;
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
}

export interface Order {
  id: string;
  code: string;
  status: OrderStatus;
  items: OrderItem[];
  totalCents: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthStatus {
  authenticated: boolean;
  needsBootstrap: boolean;
  envManaged: boolean;
  envHasUsername?: boolean;
  username?: string;
}
