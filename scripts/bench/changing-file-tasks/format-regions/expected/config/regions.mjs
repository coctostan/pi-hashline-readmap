/** Where the service runs. The first region of `failover` that answers takes a failed region's traffic. */
export const DEFAULT_REGION = "us-east";

export const REGIONS = {
  "us-east": {
    city: "Virginia",
    endpoint: "https://use1.api.example.com",
    timeoutMs: 3000,
    retries: 3,
    zones: [
      "use1-az-a",
      "use1-az-b",
      "use1-az-c",
      "use1-az-d",
      "use1-az-f",
    ],
    failover: ["us-west", "ca-central"],
    spareZones: ["usw2-az-c", "cac1-az-d"],
  },
  "us-west": {
    city: "Oregon",
    endpoint: "https://usw2.api.example.com",
    timeoutMs: 3000,
    retries: 3,
    zones: [
      "usw2-az-a",
      "usw2-az-b",
      "usw2-az-c",
      "usw2-az-d",
    ],
    failover: ["us-east", "ca-central"],
    spareZones: ["use1-az-c", "cac1-az-d"],
  },
  "ca-central": {
    city: "Montreal",
    endpoint: "https://cac1.api.example.com",
    timeoutMs: 3500,
    retries: 2,
    zones: [
      "cac1-az-a",
      "cac1-az-b",
      "cac1-az-d",
    ],
    failover: ["us-east"],
    spareZones: ["use1-az-c"],
  },
  "eu-west": {
    city: "Dublin",
    endpoint: "https://euw1.api.example.com",
    timeoutMs: 4500,
    retries: 3,
    zones: [
      "euw1-az-a",
      "euw1-az-b",
      "euw1-az-c", // drained until May
      "euw1-az-d",
      "euw1-az-e",
    ],
    failover: ["eu-central", "eu-north"],
    spareZones: ["euc1-az-c", "eun1-az-c"],
  },
  "eu-central": {
    city: "Frankfurt",
    endpoint: "https://euc1.api.example.com",
    timeoutMs: 3000,
    retries: 3,
    zones: [
      "euc1-az-a",
      "euc1-az-b",
      "euc1-az-c",
      "euc1-az-d",
    ],
    failover: ["eu-west", "eu-north"],
    spareZones: ["euw1-az-c", "eun1-az-c"],
  },
  "eu-north": {
    city: "Stockholm",
    endpoint: "https://eun1.api.example.com",
    timeoutMs: 4000,
    retries: 2,
    zones: [
      "eun1-az-a",
      "eun1-az-b",
      "eun1-az-c",
    ],
    failover: ["eu-west", "eu-central"],
    spareZones: ["euw1-az-c", "euc1-az-c"],
  },
  "ap-south": {
    city: "Mumbai",
    endpoint: "https://aps1.api.example.com",
    timeoutMs: 5000,
    retries: 4,
    zones: [
      "aps1-az-a",
      "aps1-az-b",
      "aps1-az-c",
      "aps1-az-d",
    ],
    failover: ["ap-southeast", "ap-northeast"],
    spareZones: ["apse1-az-c", "apne1-az-d"],
  },
  "ap-southeast": {
    city: "Singapore",
    endpoint: "https://apse1.api.example.com",
    timeoutMs: 5000,
    retries: 4,
    zones: [
      "apse1-az-a",
      "apse1-az-b",
      "apse1-az-c",
      "apse1-az-e",
    ],
    failover: ["ap-south", "ap-northeast"],
    spareZones: ["aps1-az-c", "apne1-az-d"],
  },
  "ap-northeast": {
    city: "Tokyo",
    endpoint: "https://apne1.api.example.com",
    timeoutMs: 4000,
    retries: 4,
    zones: [
      "apne1-az-a",
      "apne1-az-c",
      "apne1-az-d",
    ],
    failover: ["ap-southeast", "ap-south"],
    spareZones: ["apse1-az-c", "aps1-az-c"],
  },
  "sa-east": {
    city: "Sao Paulo",
    endpoint: "https://sae1.api.example.com",
    timeoutMs: 6000,
    retries: 5,
    zones: [
      "sae1-az-a",
      "sae1-az-b",
      "sae1-az-c",
    ],
    failover: ["us-east", "us-west"],
    spareZones: ["use1-az-c", "usw2-az-c"],
  },
};

export function regionFor(name) {
  const region = REGIONS[name];
  if (!region) {
    throw new Error(`Unknown region: ${name}`);
  }
  return region;
}
