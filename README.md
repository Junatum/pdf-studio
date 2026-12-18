# PDF Studio by SmartSafeHub

SmartSafeHub 공식 앱. PDF와 이미지를 브라우저에서 편집·변환하며 파일을 외부 서버로 전송하지 않습니다.

## 주요 기능

- 여러 PDF 병합, 범위별 분할 및 ZIP 다운로드 (예: `1-3,4-6`)
- 드래그 또는 버튼으로 페이지 순서 변경, 개별·다중 페이지 삭제 및 90도 회전
- JPG/PNG → PDF, PDF → PNG/JPG (긴 변 최대 2048px, ZIP)
- 썸네일 및 확대 미리보기, 반응형 UI, 한국어·영어·일본어, 테마 선택

PDF 편집은 pdf-lib, 렌더링은 PDFium WASM으로 처리합니다. 별도 서버 연산이나 CDN이 필요하지 않습니다. 언어와 테마만 localStorage에 저장하고 문서는 메모리에 유지합니다.

## 제한 및 주의 사항

- 최대 30개 파일, 총 100 MiB, 300페이지, 개별 이미지 1200만 픽셀. 복잡한 문서와 저사양 모바일에서는 메모리 부담이 발생할 수 있습니다.
- 암호화 PDF는 지원하지 않습니다. 페이지 복사 과정에서 양식, 전자서명, 북마크, 링크 등 문서 수준 기능이 보존되지 않을 수 있습니다. PDF 정화 기능은 제공하지 않습니다.
- 문서에 포함되지 않은 한글·일본어 글꼴의 대체 렌더링은 보장하지 않습니다. EXIF 방향이 있는 JPEG는 미리보기와 출력 방향이 다를 수 있습니다.
- 새로고침하면 작업 내용이 사라집니다.

## OpenWrt 앱 정보

| 항목 | 값 |
| --- | --- |
| 앱 버전 | `1.2.0` |
| 패키지 버전 | `1.2.0-r3` |
| 패키지명 | `smartsafehub-app-pdf-studio` |
| 설치 경로 | `/www/pdf-studio/` |
| 접속 경로 | `/pdf-studio/` |
| 아이콘 | `icon.png` (512×512) |
| 아키텍처 | `all` |
| 의존성 | `+uhttpd` |

초기 지원 대상: ipTIME AX3000SM, ipTIME AX3000SE, ipTIME A3004T, Xiaomi AX3000T. GL-MT300N-V2는 제외합니다. 네 모델 모두 실제 패키지 설치 및 호환성 확인 대상이며, 지원 대상 선정이 기기별 QA 승인과 동일하지는 않습니다. 별도 데몬·포트·CGI·방화벽 변경 없이 기존 uHTTPd를 사용합니다.

## 개발 및 테스트

Node.js 24, npm, tar가 필요합니다. 잠금 파일을 유지하고 다음 순서로 실행합니다.

```sh
node scripts/license.mjs --source-only
npm ci --include=dev --ignore-scripts --no-audit --no-fund
npm run license:check
npm test
npm run dev
```

브라우저 통합 테스트 및 빌드:

```sh
npx playwright install --with-deps chromium webkit
npm run build
npm run release:check
npm run test:browser
npx vite preview --host 127.0.0.1
```

개발·배포 모드 모두 외부 스타일시트를 사용하여 `style-src 'self'`를 유지합니다. `npm run build`는 라이선스, SBOM, 소스 아카이브까지 생성합니다. `dist/`와 `node_modules/`는 소스 배포에 포함하지 않습니다. SDK 패키징 및 공통 출시 검토 절차는 [DEVELOPMENT.md](DEVELOPMENT.md)를 참조하세요.

## 라이선스 및 출시 상태

앱 자체 코드는 GPL-3.0-or-later이며 외부 구성 요소는 각자의 라이선스를 따릅니다. 실제 라이선스 전문과 저작권 고지는 [LICENSES/](LICENSES/)에 모아 관리합니다. 도움말의 라이선스 링크에서 고지와 SBOM, 소스 안내를 확인할 수 있습니다.

확인 가능한 외부 라이선스 원문과 글꼴·문자 매핑 고지를 정리했습니다. 라이선스 페이지에서 PDFium 통합 고지, 개별 고지, SBOM, 앱 소스 및 외부 소스 참조를 확인할 수 있습니다. 기능 QA와 정식 배포 승인은 별개입니다. Japan1 CID→Unicode 테이블은 Adobe 공식 10.002 데이터로 대체했습니다. 남은 PDFium 전체 빌드 구성 및 대응 소스 제공에 관한 검토는 [PDFIUM-REVIEW.md](PDFIUM-REVIEW.md)에 정리했습니다. SDK와 Apps Builder는 동일한 빌드·무결성 검사를 수행하며, 제품 책임자의 판단에 따라 남은 두 검토 사항은 내부 출시 차단 목록에서 제외하고 검토 기록에 보존합니다. 기존 Hub 고지 및 배포 검토와 실제 적용되는 대응 소스 제공 의무는 유지됩니다. 1.2.0-r2에서 배포 소스와 GitHub 공개 커밋의 일치, 독립 빌드(40/40 테스트), 별도 경로에 설치한 수정 앱 실행, npm 서명 및 공식 WASM 해시를 확인했습니다. r3은 이 기록과 버전별 소스 참조를 앱의 소스 안내에 반영하며 사용자가 수정한 앱을 설치하는 방법은 [DEVELOPMENT.md](DEVELOPMENT.md)에 제공합니다. PDFium의 역사적 네이티브 빌드 입력 및 전체 대응 소스 범위는 여전히 미확정입니다. 실제 QA 기록은 [QA.md](QA.md)를 참조하세요.

## 문서

| 문서 | 내용 |
| --- | --- |
| [DEVELOPMENT.md](DEVELOPMENT.md) | 개발, 패키징, 공통 출시 검토 절차 |
| [QA.md](QA.md) | QA 및 출시 승인 체크리스트 |
| [LICENSE-POLICY.md](LICENSE-POLICY.md) | 라이선스 정책 및 LICENSES 컨벤션 |
| [PDFIUM-REVIEW.md](PDFIUM-REVIEW.md) | PDFium과 글꼴·문자 데이터 검토 근거 및 남은 항목 |
| [THIRD_PARTY_NOTICES.md](LICENSES/THIRD_PARTY_NOTICES.md) | 외부 구성 요소 고지 |
| [CHANGELOG.md](CHANGELOG.md) | 버전별 변경 사항 |

Copyright (c) 2026 SmartSafeHub Contributors.
