import { permanentRedirect } from "next/navigation";

/** The old Styles page: styles became templates, so its address goes to the Templates page. */
export default function StylesPage() {
  permanentRedirect("/templates");
}
