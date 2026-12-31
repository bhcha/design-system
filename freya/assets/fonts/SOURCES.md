# 글꼴의 출처

## 그대로 넣은 것

React 디자인 시스템이 쓰는 npm 꾸러미의 파일이다. 두 쪽이 같은 파일로 그리게 하려는 것이다. `tools/sync.test.mjs`가 이 표를 읽어 설치한 파일과 바이트를 견준다.

| 파일 | 꾸러미 | 꾸러미 안의 자리 | 판 | 크기(바이트) | 라이선스 |
|---|---|---|---|---|---|
| `inter-latin-wght-normal.woff2` | `@fontsource-variable/inter` | `files/inter-latin-wght-normal.woff2` | 5.3.2 | 48368 | OFL-1.1, `OFL-inter.txt` |
| `inter-latin-ext-wght-normal.woff2` | `@fontsource-variable/inter` | `files/inter-latin-ext-wght-normal.woff2` | 5.3.2 | 85164 | OFL-1.1, `OFL-inter.txt` |
| `geist-latin-wght-normal.woff2` | `@fontsource-variable/geist` | `files/geist-latin-wght-normal.woff2` | 5.3.1 | 29400 | OFL-1.1, `OFL-geist.txt` |
| `geist-latin-ext-wght-normal.woff2` | `@fontsource-variable/geist` | `files/geist-latin-ext-wght-normal.woff2` | 5.3.1 | 16512 | OFL-1.1, `OFL-geist.txt` |
| `PretendardVariable.woff2` | `pretendard` | `dist/web/variable/woff2/PretendardVariable.woff2` | 1.3.9 | 2057688 | OFL-1.1, `OFL-pretendard.txt` |

## 고친 것

React가 쓰는 파일과 같은 파일이 아니다. 같은 파일에서 `tools/fonts/derive.py`로 만들었다. React 쪽은 원래 파일로 그린다.

| 만든 파일(`.woff2`) | 이름 | 원본 | 크기(바이트) | 라이선스 |
|---|---|---|---|---|
| `ds-hangul-400` | DS Hangul 400 | `Pretendard-Regular.subset.woff2` | 189948 | OFL-1.1, `OFL-pretendard.txt` |
| `ds-hangul-450` | DS Hangul 450 | `Pretendard-Medium.subset.woff2` | 191244 | OFL-1.1, `OFL-pretendard.txt` |
| `ds-hangul-500` | DS Hangul 500 | `Pretendard-SemiBold.subset.woff2` | 192052 | OFL-1.1, `OFL-pretendard.txt` |
| `ds-hangul-600` | DS Hangul 600 | `Pretendard-Bold.subset.woff2` | 193608 | OFL-1.1, `OFL-pretendard.txt` |
| `ds-geist-book-latin` | DS Geist Book | `geist-latin-wght-normal.woff2` | 13440 | OFL-1.1, `OFL-geist.txt` |
| `ds-geist-book-latin-ext` | DS Geist Book | `geist-latin-ext-wght-normal.woff2` | 8016 | OFL-1.1, `OFL-geist.txt` |

- **DS Hangul**: 원본의 CSS는 `Pretendard App`에 한글과 전각 글자만 맡긴다(`unicode-range`). Freya에는 글자 범위를 정하는 길이 없어 `→`, `※`, `①`까지 이 파일이 그렸다. 그래서 그 범위 밖의 글자를 뺐다. 남긴 글자의 모양과 폭은 원본과 같고, 만들 때마다 견준다.
- **DS Geist Book**: Freya는 가변 글꼴을 100 단위 굵기로만 등록해 450이 500으로 그려진다. 그래서 굵기 축을 450에 고정했다. 같은 문구를 그려 폭을 비교한다.
- 원본의 판은 pretendard 1.3.9, @fontsource-variable/geist 5.3.1이다. 원본의 SHA-256은 스크립트에 적혀 있고 다르면 만들지 않는다.

다시 만드는 법이다. 같은 판의 도구로 만들면 바이트까지 같다.

```sh
python3 -m venv target/fonts-venv
target/fonts-venv/bin/pip install -r tools/fonts/requirements.txt
target/fonts-venv/bin/python tools/fonts/derive.py ../node_modules assets/fonts
```

라이선스의 조건을 이렇게 지킨다. Pretendard의 저작권 글은 `Pretendard`를 예약된 이름(Reserved Font Name)으로 둔다. 고친 판은 그 이름을 쓸 수 없어 글꼴 안의 이름을 모두 바꿨다. Geist에는 예약된 이름이 없지만 원본과 헷갈리지 않게 함께 바꿨다. 저작권과 라이선스 글은 글꼴 안과 이 폴더에 그대로 두었고, 고친 판도 OFL-1.1이다.
