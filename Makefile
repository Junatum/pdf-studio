# SPDX-License-Identifier: GPL-3.0-or-later
include $(TOPDIR)/rules.mk

PKG_NAME:=smartsafehub-app-pdf-studio
PKG_VERSION:=1.0.16
PKG_RELEASE:=1
PKG_LICENSE:=GPL-3.0-or-later
PKG_LICENSE_FILES:=source/LICENSES/GPL-3.0-or-later.txt source/LICENSES/THIRD_PARTY_NOTICES.md source/LICENSES/adobe-afm-MustRead.html source/LICENSES/adobe-afm-copyrights.txt source/LICENSES/adobe-afm-license.txt source/LICENSES/adobe-cmap-license.txt source/LICENSES/adobe-cmap-resource-notices.txt source/LICENSES/adobe-mapping-license.txt source/LICENSES/encoding-symbol-notice.txt source/LICENSES/encoding-win1252-notice.txt source/LICENSES/encoding-zapfdingbats-notice.txt source/LICENSES/fflate.txt source/LICENSES/pako-zlib.txt source/LICENSES/pako.txt source/LICENSES/pdf-lib-standard-fonts-readme.txt source/LICENSES/pdf-lib-standard-fonts.txt source/LICENSES/pdf-lib-upng.txt source/LICENSES/pdf-lib.txt source/LICENSES/pdfium-embedded-fonts.txt source/LICENSES/pdfium-third-party.md source/LICENSES/pdfium-wrapper.txt source/LICENSES/pdfkit-winansi-license.txt source/LICENSES/tslib-copyright.txt source/LICENSES/tslib.txt
PKG_MAINTAINER:=SmartSafeHub Contributors
PKGARCH:=all

include $(INCLUDE_DIR)/package.mk

define Package/$(PKG_NAME)
  SECTION:=utils
  CATEGORY:=Utilities
  TITLE:=PDF Studio
  DEPENDS:=+uhttpd
endef

define Package/$(PKG_NAME)/description
  Local browser PDF editor and converter. No server-side PDF processing.
endef

define Build/Prepare
	$(INSTALL_DIR) $(PKG_BUILD_DIR)/source
	$(CP) ./src ./scripts ./tests ./LICENSES ./.github ./.gitattributes ./.gitignore ./package.json ./package-lock.json ./Makefile ./LICENSE ./README.md ./QA.md ./DEVELOPMENT.md ./CHANGELOG.md ./LICENSE-POLICY.md ./PDFIUM-REVIEW.md ./THIRD_PARTY_NOTICES.md ./license-policy.json ./icon.png ./index.html ./legal.html ./vite.config.js ./playwright.config.js $(PKG_BUILD_DIR)/source/
endef

define Build/Configure
endef

define Build/Compile
	cd $(PKG_BUILD_DIR)/source && node scripts/license.mjs --source-only && node scripts/release.mjs --package-preflight
	cd $(PKG_BUILD_DIR)/source && npm ci --include=dev --ignore-scripts --no-audit --no-fund && node scripts/build.mjs
	cd $(PKG_BUILD_DIR)/source && node scripts/release.mjs --package-check
endef

define Package/$(PKG_NAME)/install
	cd $(PKG_BUILD_DIR)/source && node scripts/release.mjs --package-check
	$(INSTALL_DIR) $(1)/www/pdf-studio
	$(CP) $(PKG_BUILD_DIR)/source/dist/. $(1)/www/pdf-studio/
endef

$(eval $(call BuildPackage,$(PKG_NAME)))
