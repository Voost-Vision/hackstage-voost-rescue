#pragma once

#include <cmath>

namespace atlas_festival {
constexpr int ivory = 0xfaf8ef, mist = 0xd7e3ef, blue = 0x254cf5;
constexpr int ink = 0x13254b, orange = 0xff632d, gold = 0xffd26b;
constexpr double pi = 3.14159265358979323846;
constexpr double deck = 0.24;

// The edge of the deck steps back at both ends, leaving two short wings.
inline void platform() {
    constexpr V rim[] = {
        {-2.90, -0.46, 0}, {-2.60, -0.80, 0}, {2.60, -0.80, 0},
        {2.90, -0.46, 0}, {2.90, 0.85, 0}, {2.65, 1.10, 0},
        {-2.65, 1.10, 0}, {-2.90, 0.85, 0}
    };
    constexpr double levels[] = {0, 0.145, 0.17, deck};
    constexpr int colors[] = {ink, orange, mist};
    for (int i = 0; i < 8; ++i) {
        const V a = rim[i], b = rim[(i + 1) % 8];
        tri({0, 0, 0}, b, a, ink);
        tri({0, 0, deck}, {a.x, a.y, deck}, {b.x, b.y, deck}, ivory);
        for (int j = 0; j < 3; ++j) {
            double lo = levels[j], hi = levels[j + 1];
            quad({a.x, a.y, lo}, {b.x, b.y, lo}, {b.x, b.y, hi}, {a.x, a.y, hi}, colors[j]);
        }
    }
    for (int i = 0; i < 3; ++i) {
        double rise = 0.06 + 0.08 * i;
        box({0, -1.05 + 0.10 * i, rise / 2}, {2.12 - 0.16 * i, 0.10, rise}, mist);
        box({0, -1.05 + 0.10 * i, rise + 0.01}, {2.12 - 0.16 * i, 0.10, 0.02}, ivory);
    }
}

// One continuous fan. Each of the nine sails has a rounded lip and
// converges on a smaller, almost smooth arch at the back.
inline V shellPoint(double u, double depth) {
    double angle = (u - 0.5) * pi;
    double lobe = std::abs(std::sin(9 * pi * u)) * (1 - 0.85 * depth);
    double c = std::cos(angle);
    return {(2.64 + 0.18 * lobe - 0.37 * depth) * std::sin(angle),
            1.02 * depth + (1 - depth) * (-0.60 + 0.38 * c - 0.18 * lobe),
            deck + (2.26 + 0.20 * lobe - 0.42 * depth + 0.48 * depth * (1 - depth)) * c};
}

inline V archPoint(double u, double inset) {
    double angle = (u - 0.5) * pi;
    return {(2.56 - inset) * std::sin(angle), -0.62 + 0.38 * std::cos(angle),
            deck + (2.18 - inset) * std::cos(angle)};
}

inline void vault() {
    constexpr int colors[] = {blue, mist, blue, ivory, orange, ivory, blue, mist, blue};
    constexpr int samples = 10, count = 9 * samples;
    constexpr double depth[] = {0, 0.085, 0.32, 0.60, 0.84, 1};
    for (int i = 0; i < count; ++i) {
        double u = double(i) / count, v = double(i + 1) / count;
        for (int j = 0; j < 5; ++j) {
            double d = depth[j], e = depth[j + 1];
            quad(shellPoint(u, d), shellPoint(v, d), shellPoint(v, e), shellPoint(u, e),
                 j == 0 ? ivory : colors[i / samples]);
        }
        // Fold the shell inward over a recessed strip of lights.
        quad(archPoint(u, 0), archPoint(v, 0), shellPoint(v, 0), shellPoint(u, 0), gold);
        constexpr double offsets[] = {0, 0.045, 0.205, 0.25};
        constexpr int trim[] = {orange, ink, ivory};
        for (int k = 0; k < 3; ++k) {
            double a = offsets[k], b = offsets[k + 1];
            quad(archPoint(u, b), archPoint(v, b), archPoint(v, a), archPoint(u, a), trim[k]);
        }
        quad(archPoint(u, 0.25), shellPoint(u, 1), shellPoint(v, 1), archPoint(v, 0.25), mist);
    }
    for (int i = 1; i < 26; ++i) {
        V p = archPoint(i / 26.0, 0.125);
        rod({p.x, p.y - 0.028, p.z}, {p.x, p.y + 0.02, p.z}, 0.045, i % 3 ? gold : ivory, 8);
    }
}

inline void screen() {
    // Layered cut-paper sunset. All the artwork sits inside the bezel.
    box({0, 0.36, 1.08}, {2.74, 0.13, 1.34}, ink, 0.035);
    for (int s = -1; s <= 1; s += 2) {
        box({1.09 * s, 0.36, 0.35}, {0.11, 0.11, 0.22}, ink);
        box({1.33 * s, 0.289, 1.08}, {0.018, 0.016, 1.24}, blue);
    }
    auto sun = [](int i, int sign) -> V {
        double a = i * pi / 32;
        return {sign * 0.475 * std::sin(a), 0.282, 1.15 + 0.475 * std::cos(a)};
    };
    tri(sun(1, -1), sun(1, 1), sun(0, 1), ivory);
    for (int i = 1; i < 31; ++i) {
        quad(sun(i + 1, -1), sun(i + 1, 1), sun(i, 1), sun(i, -1),
             i < 7 ? ivory : (i < 13 ? gold : orange));
    }
    tri(sun(32, 1), sun(31, 1), sun(31, -1), orange);

    constexpr int sea[] = {blue, mist, blue, ink};
    for (int k = 0; k < 4; ++k) {
        auto wave = [k](int i, bool top) -> V {
            double x = 1.30 * (i / 24.0 - 1);
            double z = 1.035 - 0.13 * k + 0.117 * std::sin(3.55 * x + 1.39 * k)
                       + 0.047 * std::sin(5.2 * x - k);
            return {x, 0.27 - 0.009 * k, top ? z : 0.45};
        };
        for (int i = 0; i < 48; ++i)
            quad(wave(i, false), wave(i + 1, false), wave(i + 1, true), wave(i, true), sea[k]);
    }
    for (int s = -1; s <= 1; s += 2) {
        for (int i = 0; i < 3; ++i) {
            box({s * (0.65 + 0.17 * i), 0.28, 1.25 + 0.105 * ((i + s + 1) % 3)},
                {0.072 + 0.042 * i, 0.01, 0.021}, i == 1 ? ivory : gold);
        }
    }
}

// A pair of open lattice towers, visible between the flown cabinets and shell.
inline void tower(double x) {
    constexpr double r = 0.095;
    for (int i = 0; i < 4; ++i) {
        double a = x + (i & 1 ? r : -r), b = (i & 2) ? 0.20 : 0.01;
        rod({a, b, deck}, {a, b, 1.135}, 0.022, ink, 6);
    }
    for (int i = 0; i < 3; ++i) {
        double z = deck + 0.29 * i;
        for (int s = -1; s <= 1; s += 2) {
            rod({x - s * r, 0.01, z}, {x + s * r, 0.01, z + 0.29}, 0.014, blue, 5);
            rod({x + s * r, 0.01, z}, {x + s * r, 0.20, z + 0.29}, 0.013, ink, 5);
        }
        box({x, 0.105, z + 0.012}, {0.24, 0.24, 0.024}, mist);
    }
    box({x, 0.105, 1.12}, {0.24, 0.24, 0.03}, ink);
    rod({x, 0.105, 1.12}, {x, 0.105, 1.285}, 0.066, blue, 8);
}

inline void lineArray(double x) {
    rod({x, -0.35, 1.45}, {x, -0.35, 1.66}, 0.036, ink, 8);
    box({x, -0.38, 1.475}, {0.36, 0.29, 0.036}, blue);
    // The lower cabinets curl back to cover the first rows.
    auto edge = [x](int sign, double row, double depth) -> V {
        return {x + sign * 0.16, -0.51 + 0.0065 * row * row + depth, 1.46 - 0.15 * row};
    };
    for (int i = 0; i < 5; ++i) {
        double j = i + 0.91, k = i + 1;
        quad(edge(-1, j, 0), edge(1, j, 0), edge(1, i, 0), edge(-1, i, 0), ink);
        quad(edge(-1, k, 0), edge(1, k, 0), edge(1, j, 0), edge(-1, j, 0), i == 4 ? orange : blue);
        quad(edge(1, k, 0.24), edge(-1, k, 0.24), edge(-1, i, 0.24), edge(1, i, 0.24), ink);
        for (int s = -1; s <= 1; s += 2) {
            quad(edge(s, k, 0), edge(s, k, 0.24), edge(s, i, 0.24), edge(s, i, 0), ink);
        }
    }
    for (int i = 0; i <= 5; i += 5)
        quad(edge(-1, i, 0), edge(1, i, 0), edge(1, i, 0.24), edge(-1, i, 0.24), ink);
}

inline void subwoofer(double x) {
    box({x, -0.49, 0.455}, {0.52, 0.43, 0.43}, ink, 0.024);
    rod({x, -0.70, 0.455}, {x, -0.721, 0.455}, 0.172, blue, 20);
    rod({x, -0.72, 0.455}, {x, -0.732, 0.455}, 0.145, ink, 20);
    rod({x, -0.73, 0.455}, {x, -0.75, 0.455}, 0.054, mist, 12);
}

inline void spotlight(double x, double y, double floor, int lens) {
    box({x, y, floor + 0.025}, {0.29, 0.20, 0.05}, blue);
    for (int s = -1; s <= 1; s += 2)
        box({x + s * 0.114, y, floor + 0.109}, {0.025, 0.052, 0.16}, ink);
    auto axis = [=](double d) -> V {
        return {x + (x < 0 ? d : -d) * 0.43, y - d * 0.82, floor + 0.16 + d * 0.38};
    };
    rod(axis(-0.102), axis(0.096), 0.106, ink, 12);
    rod(axis(0.092), axis(0.119), 0.111, ivory, 12);
    rod(axis(0.118), axis(0.128), 0.087, lens, 12);
}

inline void console() {
    box({0, -0.17, 0.395}, {0.91, 0.30, 0.31}, blue, 0.022);
    box({0, -0.17, 0.561}, {1.00, 0.35, 0.04}, ink);
    for (int i = -5; i <= 5; ++i) {
        double h = 0.05 + 0.105 * (0.5 + 0.5 * std::cos(i * 2.07));
        box({0.068 * i, -0.324, 0.402}, {0.032, 0.017, h}, i % 3 ? ivory : gold);
    }
    for (int s = -1; s <= 1; s += 2) {
        double x = 0.29 * s;
        rod({x, -0.17, 0.58}, {x, -0.17, 0.596}, 0.129, mist, 16);
        rod({x, -0.17, 0.595}, {x, -0.17, 0.601}, 0.052, ink, 12);
    }
    for (int i = -1; i <= 1; ++i)
        box({i * 0.07, -0.17 + i * 0.03, 0.593}, {0.026, 0.053, 0.027}, orange);
}

} // namespace atlas_festival

inline void stage() {
    atlas_festival::platform();
    atlas_festival::vault();
    atlas_festival::screen();
    atlas_festival::console();
    for (int s = -1; s <= 1; s += 2) {
        atlas_festival::tower(s * 1.94);
        atlas_festival::lineArray(s * 1.61);
        atlas_festival::subwoofer(s * 2.03);
        atlas_festival::spotlight(s * 2.03, -0.49, 0.67, atlas_festival::gold);
        atlas_festival::spotlight(s * 1.16, -0.55, 0.24, atlas_festival::orange);
    }
}

namespace atlas_festival {

// Sweep one side of the tent from the peak to a sagging hem.
// Quarter turns make the neighbouring seams meet at each hip.
inline V tentPoint(int face, double u, double t, double drop = 0) {
    double x = 0.75 * t * (2 * u - 1), y = -0.75 * t;
    double z = 1.305 - 0.455 * t - 0.37 * t * (1 - t)
               - 0.068 * t * std::sin(pi * u) - drop;
    switch (face) {
        case 0: return {x, y, z};
        case 1: return {-y, x, z};
        case 2: return {-x, -y, z};
        default: return {y, -x, z};
    }
}

inline void canvas(int face) {
    constexpr double tiers[] = {0, 0.18, 0.4, 0.65, 0.90, 1};
    constexpr int stripes[] = {ivory, blue, ivory, blue, ivory};
    for (int i = 0; i < 20; ++i) {
        double u = i / 20.0, v = (i + 1) / 20.0;
        int color = stripes[i / 4];
        tri(tentPoint(face, u, tiers[1]), tentPoint(face, v, tiers[1]), tentPoint(face, u, 0), color);
        for (int k = 1; k < 5; ++k) {
            double a = tiers[k], b = tiers[k + 1];
            quad(tentPoint(face, u, b), tentPoint(face, v, b),
                 tentPoint(face, v, a), tentPoint(face, u, a), color);
        }
        double a = 0.06 + 0.06 * std::abs(std::sin(pi * i / 4));
        double b = 0.06 + 0.06 * std::abs(std::sin(pi * (i + 1) / 4));
        quad(tentPoint(face, u, 1, a), tentPoint(face, v, 1, b),
             tentPoint(face, v, 1), tentPoint(face, u, 1), color);
        quad(tentPoint(face, u, 1, a + 0.022), tentPoint(face, v, 1, b + 0.022),
             tentPoint(face, v, 1, b), tentPoint(face, u, 1, a), orange);
    }
    V corner = tentPoint(face, 0, 0.90);
    V other = tentPoint(face, 1, 0.90);
    box({corner.x, corner.y, 0.02}, {0.13, 0.13, 0.04}, blue);
    rod({corner.x, corner.y, 0.04}, {corner.x, corner.y, 0.827}, 0.032, ivory, 8);
    // Taper the top of the post to the seam instead of piercing the fabric.
    auto shoulder = [corner](int j) -> V {
        double a = pi * j / 2;
        return {corner.x + 0.032 * std::cos(a), corner.y + 0.032 * std::sin(a), 0.827};
    };
    for (int i = 0; i < 4; ++i)
        tri(shoulder(i), shoulder(i + 1), corner, ivory);
    rod({corner.x, corner.y, 0.04}, {corner.x, corner.y, 0.14}, 0.039, orange, 8);
    rod({corner.x, corner.y, 0.735}, {other.x, other.y, 0.735}, 0.023, mist, 6);
    for (int i = 0; i <= 1; ++i) {
        V a = tentPoint(face, i, 0.90), b = tentPoint(face, 0.22 + 0.56 * i, 0.90);
        rod({a.x, a.y, 0.52}, {b.x, b.y, 0.735}, 0.015, blue, 6);
    }
}

inline V pennant(double t, double v, int side) {
    // Each vertical fold crosses both tails. Taper only the last quarter.
    double width = t < 0.75 ? 1 : 4 * (1 - t);
    return {-0.29 + 0.695 * t, 0.082 * std::sin(2 * pi * t),
            1.195 + side * 0.36 * (0.5 - v * width) + 0.052 * std::sin(2 * pi * t) - 0.05 * t};
}

inline void mastAndPennant() {
    rod({-0.29, 0, 0}, {-0.29, 0, 0.045}, 0.115, ink, 16);
    rod({-0.29, 0, 0.045}, {-0.29, 0, 0.085}, 0.079, blue, 12);
    rod({-0.29, 0, 0.085}, {-0.29, 0, 1.45}, 0.019, ink, 8);
    rod({-0.29, 0, 1.45}, {-0.29, 0, 1.50}, 0.031, gold, 10);
    for (int i = 0; i < 2; ++i)
        rod({-0.29, 0, 1.02 + i * 0.31}, {-0.29, 0, 1.06 + i * 0.31}, 0.024, ivory, 8);
    constexpr double bands[] = {0, 0.115, 0.5};
    for (int side = -1; side <= 1; side += 2) {
        for (int i = 0; i < 32; ++i) {
            double u = i / 32.0, v = (i + 1) / 32.0;
            for (int k = 0; k < 2; ++k) {
                double a = bands[k], b = bands[k + 1];
                int color = i < 4 ? blue : (k == 0 ? gold : orange);
                if (i == 31)
                    tri(pennant(u, a, side), pennant(v, a, side), pennant(u, b, side), color);
                else
                    quad(pennant(u, a, side), pennant(v, a, side),
                         pennant(v, b, side), pennant(u, b, side), color);
            }
        }
    }
}

} // namespace atlas_festival

inline void canopy() {
    for (int i = 0; i < 4; ++i)
        atlas_festival::canvas(i);
    rod({0, 0, 1.24}, {0, 0, 1.315}, 0.058, atlas_festival::orange, 12);
    rod({0, 0, 1.315}, {0, 0, 1.35}, 0.035, atlas_festival::gold, 12);
}

inline void flag() {
    atlas_festival::mastAndPennant();
}
