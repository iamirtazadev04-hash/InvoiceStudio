import {
  Aclonica,
  Archivo,
  Archivo_Black,
  Cormorant_Garamond,
  Fraunces,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  JetBrains_Mono,
  Lora,
  Nunito_Sans,
  Playfair_Display,
  Poppins,
  Source_Sans_3,
  Space_Grotesk,
  Space_Mono,
} from "next/font/google";

const aclonica = Aclonica({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-aclonica",
  display: "swap",
});

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

const archivoBlack = Archivo_Black({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-archivo-black",
  display: "swap",
});

const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-cormorant-garamond",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
  display: "swap",
});

const nunitoSans = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-nunito-sans",
  display: "swap",
});

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair-display",
  display: "swap",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

const sourceSans3 = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-source-sans-3",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-space-mono",
  display: "swap",
});

export const invoiceFontVariables = [
  aclonica.variable,
  archivo.variable,
  archivoBlack.variable,
  cormorantGaramond.variable,
  fraunces.variable,
  ibmPlexMono.variable,
  ibmPlexSans.variable,
  jetbrainsMono.variable,
  lora.variable,
  nunitoSans.variable,
  playfairDisplay.variable,
  poppins.variable,
  sourceSans3.variable,
  spaceGrotesk.variable,
  spaceMono.variable,
].join(" ");

export const invoiceFontFamilyVars = {
  aclonica: aclonica.style.fontFamily,
  archivo: archivo.style.fontFamily,
  archivoBlack: archivoBlack.style.fontFamily,
  cormorantGaramond: cormorantGaramond.style.fontFamily,
  fraunces: fraunces.style.fontFamily,
  ibmPlexMono: ibmPlexMono.style.fontFamily,
  ibmPlexSans: ibmPlexSans.style.fontFamily,
  jetbrainsMono: jetbrainsMono.style.fontFamily,
  lora: lora.style.fontFamily,
  nunitoSans: nunitoSans.style.fontFamily,
  playfairDisplay: playfairDisplay.style.fontFamily,
  poppins: poppins.style.fontFamily,
  sourceSans3: sourceSans3.style.fontFamily,
  spaceGrotesk: spaceGrotesk.style.fontFamily,
  spaceMono: spaceMono.style.fontFamily,
};
