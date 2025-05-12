export type SummaryType = {
    total_scraped: number;
    total_assigned: number;
    requested_for_approval: number;
    published_universities: number;
};

export type DailyRunRate = {
    date: string;
    published: number;
    scraped: number
}

export type StateMetrics = {
    state: string
    published: number;
    total_scraped: number;
}

export type DailyAverages = {
    new_university_daily_avg: number;
    published_university_daily_avg: number
}

export type PublishRate = {
    publish_rate: number;
    status: string
}

export type UserAssignment = {
    validator: string;
    assigned: number;
    published: number;
}