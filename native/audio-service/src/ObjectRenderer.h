// Immersive object kernel (IMM-objects, protocol 45): the native twin of src/shared/music/objectAudio.ts `objectMatrix`.
// Header-only, plain C++17, no JUCE. It adds nothing to the panner law: an object's matrix is mmsurround::computeMatrix
// (constant power; size -> the panner's spread, width 60, no LFE send) scaled by the distance gain and the object's own gain.
//
// Threads: matrixOf is real-time safe (fixed arrays, no allocation / locks / IPC / disk) but the engine calls it on the
// control side (Controller::setGraph) and the audio thread only reads the finished gains, so process() cost is one
// mmsurround::Ramp::addTerm per object and block.
//
// Units match the TS reference: azimuth / elevation in degrees (0 = front, positive = left), distance >= 0.1 (1 = reference,
// 1/d beyond it, never above 1), size 0..1, gainDb -96..12. Matrix layout is destination-major (mmsurround).
#pragma once

#include "SurroundPanner.h"

#include <cmath>

namespace mmobject
{
constexpr int kMaxObjects = 128; // mirrors MAX_GRAPH_OBJECTS in audioGraph.ts

struct Object
{
    double azimuth = 0.0;   // -180..180
    double elevation = 0.0; // 0..90
    double distance = 1.0;  // 0.1..100
    double size = 0.0;      // 0..1
    double gainDb = 0.0;    // -96..12
};

// Same ranges as GRAPH_OBJECT_RANGES / OBJECT_RANGES; non-finite -> the default (a bad value never reaches a gain).
inline Object sanitize (const Object& o) noexcept
{
    Object r;
    r.azimuth = mmsurround::detail::clampOr (o.azimuth, -180.0, 180.0, 0.0);
    r.elevation = mmsurround::detail::clampOr (o.elevation, 0.0, 90.0, 0.0);
    r.distance = mmsurround::detail::clampOr (o.distance, 0.1, 100.0, 1.0);
    r.size = mmsurround::detail::clampOr (o.size, 0.0, 1.0, 0.0);
    r.gainDb = mmsurround::detail::clampOr (o.gainDb, -96.0, 12.0, 0.0);
    return r;
}

// min(1, 1/distance) * 10^(gainDb/20): objectLevel in the TS reference.
inline double level (const Object& o) noexcept
{
    const double d = o.distance;
    return (d > 1.0 ? 1.0 / d : 1.0) * std::pow (10.0, o.gainDb / 20.0);
}

// Writes the dense matrix (destCount x sourceCount, destination-major) into gains[mmsurround::kMaxGains]; returns destCount
// (0 for Stereo / an unknown format / a bad source count: gains then all 0).
inline int matrixOf (mmsurround::Format f, const Object& obj, int sourceCount, double* gains) noexcept
{
    const Object o = sanitize (obj);
    mmsurround::Pan p;
    p.azimuth = o.azimuth; p.elevation = o.elevation; p.spread = o.size; p.width = 60.0; p.lfe = 0.0;
    const int dests = mmsurround::computeMatrix (f, p, sourceCount, gains);
    const double k = level (o);
    for (int i = 0; i < mmsurround::kMaxGains; ++i) gains[i] *= k;
    return dests;
}
}
