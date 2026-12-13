# Configurație comună celor două APK-uri de laborator. Se încarcă din directorul fiecăruia.
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/.local/opt/android-sdk}}"
api="${ANDROID_API:-}"
if [[ -z "$api" ]]; then
    if [[ -r "$sdk/platforms/android-36/android.jar" && -x "$sdk/build-tools/36.0.0/aapt2" ]]; then
        api=36
    else
        api=33
    fi
fi
case "$api" in
    36) revision=36.0.0; suffix=-api36 ;;
    33) revision=34.0.0; suffix= ;;
    *) echo "ANDROID_API trebuie să fie 36 sau 33." >&2; exit 1 ;;
esac
if [[ "${BUILD_TOOLS:-$revision}" != "$revision" ]]; then
    echo "Pentru API $api folosește BUILD_TOOLS=$revision." >&2
    exit 1
fi
tools="$sdk/build-tools/$revision"
platform="$sdk/platforms/android-$api/android.jar"
if [[ ! -r "$platform" || ! -x "$tools/aapt2" ]]; then
    echo "Verifică Android SDK Platform $api și Build Tools $revision în $sdk." >&2
    exit 1
fi

check_apk() {
    local metadata
    "$tools/zipalign" -c 4 "$1"
    metadata=$("$tools/aapt" dump badging "$1")
    grep -Fq "compileSdkVersion='$api'" <<< "$metadata"
    grep -Fxq "sdkVersion:'25'" <<< "$metadata"
    grep -Fxq "targetSdkVersion:'$api'" <<< "$metadata"
    echo "APK nesemnat · compile și target $api · min 25 · Build Tools $revision"
}
